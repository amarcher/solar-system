import { Vector3 } from 'three';
import rows from './encounter.json';

// Geometric Earth-centered ICRF vectors. The second state in each row
// is the Sun. Rotation into Three coordinates preserves handedness.
export const radius = 6371;
export const duration = (rows.length - 1) * 60;
const epoch = Date.UTC(2026, 11, 3, 19, 30);
const vector = (r: number[], i: number) => new Vector3(r[i], r[i + 2], -r[i + 1]);
const states = rows.map((r) => [vector(r, 0), vector(r, 3), vector(r, 6), vector(r, 9)]);

function interpolate(seconds: number, index: number) {
  const i = Math.min(states.length - 2, Math.floor(seconds / 60));
  const u = seconds / 60 - i;
  const a = states[i],
    b = states[i + 1];
  const p = a[index],
    v = a[index + 1],
    w = b[index + 1];
  const delta = b[index].clone().sub(p);
  const position = p
    .clone()
    .addScaledVector(delta, u * u * (3 - 2 * u))
    .addScaledVector(v, 60 * u * (1 - u) ** 2)
    .addScaledVector(w, 60 * u * u * (u - 1));
  const velocity = delta
    .multiplyScalar((u * (1 - u)) / 10)
    .addScaledVector(v, 1 - 4 * u + 3 * u * u)
    .addScaledVector(w, 3 * u * u - 2 * u);
  return { position, velocity };
}
export function encounter(t: number) {
  const seconds = Math.min(duration, Math.max(0, t));
  const { position, velocity } = interpolate(seconds, 0);
  const sun = interpolate(seconds, 2);
  const solarSpeed = velocity.clone().sub(sun.velocity).length();
  return {
    position,
    velocity,
    sun: sun.position.normalize(),
    solarSpeed,
    altitude: position.length() - radius,
    utc: new Date(epoch + Math.round(seconds) * 1000).toISOString().slice(11, 19),
  };
}

function periapsis() {
  let lo = 0,
    hi = duration;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const { position, velocity } = interpolate(mid, 0);
    if (position.dot(velocity) < 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
export const closest = periapsis();
export const normal = encounter(closest).position.cross(encounter(closest).velocity).normalize();

export class Flyby {
  seconds = 0;
  playing: boolean;
  aboard = false;
  yaw = 0;
  pitch = 0;
  zoom = 1;
  readonly reduced: boolean;
  readonly room: boolean;
  constructor(reduced: boolean, room = false) {
    this.room = room;
    this.reduced = reduced;
    this.playing = !reduced;
  }
  seek(t: number) {
    this.playing = false;
    this.seconds = Math.min(duration, Math.max(0, t));
  }
  play() {
    if (this.seconds === duration) this.seconds = 0;
    this.playing = true;
  }
  advance(dt: number) {
    if (!this.playing) return;
    this.seconds = Math.min(duration, this.seconds + Math.min(dt, 0.1) * 150);
    if (this.seconds === duration) this.playing = false;
  }
  camera(aboard: boolean) {
    this.aboard = aboard;
    this.yaw = this.pitch = 0;
    this.zoom = 1;
  }
  brief(snapshot = true) {
    const context =
      'Europa Clipper Earth gravity assist on 3 December 2026. JPL Horizons prediction based on tracking through November 18. ' +
      (this.playing ? 'Playing. ' : 'Paused. ') +
      (this.aboard ? 'Illustrated view from Clipper. ' : 'Earth-centered view with enlarged gold marker. ') +
      (this.room
        ? 'Room model. Tap Earth to pause or resume. Select a point along the path to seek. Offer “closest approach” or “back to the image”. Earth appearance is illustrated. '
        : 'Offer “closest approach”, “ride with Clipper”, “show the whole path” or “back to the story”. ');
    if (!snapshot && this.playing) return context;
    const state = encounter(this.seconds);
    return (
      context +
      'At the moment sampled, ' +
      state.utc +
      ' UTC, about ' +
      Math.round(state.altitude) +
      ' km above a spherical Earth. Relative to Earth ' +
      state.velocity.length().toFixed(2) +
      ' km/s. Relative to the Sun ' +
      state.solarSpeed.toFixed(2) +
      ' km/s.'
    );
  }
  command(text: string) {
    const q = normalize(text);
    if (/^(?:show (?:me |us )?|jump to |go to )?(?:the )?closest (?:approach|point|pass)$/.test(q))
      this.seek(closest);
    else if (
      /^(?:ride with (?:europa )?clipper|show (?:me |us )?(?:earth |the view )?from (?:the spacecraft|clipper)|go on board)$/.test(
        q,
      )
    ) {
      if (this.room)
        return 'The room model stays fixed so you can move around it. Select a point on the path or ask for closest approach.';
      this.camera(true);
    } else if (/^(?:show (?:me |us )?)?(?:the )?(?:whole path|whole trajectory|overview)$/.test(q))
      this.camera(false);
    else if (/^(?:play|resume|continue)$/.test(q)) this.play();
    else if (/^(?:pause|stop|hold it there)$/.test(q)) this.playing = false;
    else if (/^(?:replay|restart)(?: the flyby)?$/.test(q)) {
      this.seconds = 0;
      this.play();
    } else if (
      /^(?:how|why) (?:did|does) (?:it|clipper|europa clipper) (?:get faster|speed up|gain speed)$/.test(q)
    ) {
      const before = encounter(0),
        after = encounter(duration);
      return (
        'Earth is moving around the Sun. Its gravity turned Clipper’s velocity toward Earth’s direction of motion. In these 90 modeled minutes its speed relative to the Sun rose from ' +
        before.solarSpeed.toFixed(1) +
        ' to ' +
        after.solarSpeed.toFixed(1) +
        ' km/s. Relative to Earth it sped up on approach and slowed down on departure. The full assist spans a longer interval.'
      );
    } else if (!/^(?:how (?:fast|high|close).*|where is (?:it|clipper)(?: now)?|what time is it)$/.test(q))
      return;
    return this.brief();
  }
}
function normalize(text: string) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[!?.]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:we|you) /, '')
    .replace(/^please /, '');
}
export function flybyRequest(message: string, atStory: boolean) {
  const q = normalize(message);
  return (
    /^(?:show(?: me| us)?|watch|play|replay|open|see) (?:the )?(?:europa )?clipper[’']?s? (?:earth )?(?:flyby|gravity assist)$/.test(
      q,
    ) ||
    (atStory &&
      /^(?:show(?: me| us)?|watch|play|replay|open|see) (?:the |that )?(?:earth )?(?:flyby|gravity assist)$/.test(
        q,
      ))
  );
}
