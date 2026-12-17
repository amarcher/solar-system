import { MathUtils } from 'three';

// Open up the compressed Earth–Moon spacing as we descend, so looking
// along the horizon introduces little parallax in the visible phase.
export const skyBlend = (shot: number) => MathUtils.smootherstep(shot, 1.36, 2);
export const lunarDistance = (shot: number) => Math.pow(26, skyBlend(shot));
export const lunarSize = (shot: number) => Math.pow(17, skyBlend(shot));
export const flightSeconds = 2.2;

export interface Pan {
  yaw: number;
  pitch: number;
}

export function panBy(pan: Pan, dx: number, dy: number, width: number, height: number, sky: boolean) {
  const sensitivity = (sky ? 1.25 : 3.2) / Math.min(width, height);
  pan.yaw += dx * sensitivity * (sky ? 1 : -1);
  pan.pitch = MathUtils.clamp(pan.pitch + dy * sensitivity, sky ? -.48 : -.74, sky ? 1.35 : 2.25);
}

// Links contain a UTC instant and optional viewpoint. Never share the viewer's location.
export function moonHash(time: number, orbit = false, surface = false, ground = false) {
  return '#moon-lab=' + new Date(time).toISOString() + (ground ? '/ground' : orbit ? '/orbit' : surface ? '/earth' : '');
}

export function readMoonScene(hash: string): number | null {
  hash = hash.replace(/\/(orbit|earth|ground|rise)$/, '');
  if (!/^#moon-lab=\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(hash)) return null;
  const time = Date.parse(hash.slice('#moon-lab='.length));
  return Number.isFinite(time) && moonHash(time) === hash ? time : null;
}

// Shot 0 starts at Earth, 1 frames the orbit, 2 looks back up at the Moon.
// The render loop drives the path directly, independently of HUD rerenders.
export interface Flight {
  shot: number;
  speed: number;
  elapsed: number;
  destination: number;
  tour: boolean;
}

export function advanceFlight(flight: Flight, delta: number) {
  const dt = MathUtils.clamp(delta, 0, .08);
  if (flight.tour) {
    flight.elapsed += dt;
    const t = flight.elapsed;
    flight.shot = MathUtils.clamp((t-2.2)/4,0,1) + MathUtils.clamp((t-10.5)/flightSeconds,0,1);
    flight.speed = t > 10.5 && t < 10.5 + flightSeconds ? 1/flightSeconds : t > 2.2 && t < 6.2 ? .25 : 0;
    if (t >= 10.5 + flightSeconds) {
      flight.destination = 2;
      flight.tour = false;
    }
    return;
  }
  const gap = flight.destination - flight.shot;
  if (!gap && !flight.speed) return;
  // Accelerate through reversals instead of flipping the camera velocity.
  const desired = Math.sign(gap) * Math.min(1/flightSeconds, Math.sqrt(5 * Math.abs(gap)));
  flight.speed += MathUtils.clamp(desired-flight.speed, -3*dt, 3*dt);
  const next = flight.shot + dt * flight.speed;
  if ((flight.destination-next)*gap <= 0) {
    flight.shot = flight.destination;
    flight.speed = 0;
  } else {
    flight.shot = MathUtils.clamp(next, 0, 2);
  }
}

export interface MoonFrame extends Flight {
  sunCue: React.RefObject<HTMLSpanElement | null>;
  pan: Pan;
  ground: boolean;
  landing: number;
  hold?: number;
  onLanding: (landed: boolean) => void;
  marker: React.RefObject<HTMLButtonElement | null>;
  veil: React.RefObject<HTMLDivElement | null>;
  riseAzimuth?: number;
  riseAltitude?: number;
  aimRevision: number;
  rate: number;
  remainderMs?: number;
  playing: boolean;
  onTime: (time: number) => void;
  onStage: (stage: number) => void;
  phase: string;
  fraction: number;
  time: number;
}

// One render delta drives both motion and time, even during a reversal.
export function advanceMoonFrame(frame: MoonFrame, delta: number) {
  const dt = MathUtils.clamp(delta, 0, .08);
  if (frame.playing) {
    // Carry sub-millisecond time across frames, particularly at real time.
    const elapsed = dt * frame.rate * 1000 + (frame.remainderMs ?? 0);
    const whole = Math.round(elapsed);
    frame.remainderMs = elapsed - whole;
    frame.time += whole;
    frame.onTime(frame.time);
  }
  if (frame.ground && frame.hold && frame.hold > 0) {
    frame.hold = Math.max(0,frame.hold - dt);
  } else if (frame.ground && frame.landing < 1) {
    frame.landing = Math.min(1, frame.landing + dt / 3);
    if (frame.landing === 1) frame.onLanding(true);
  } else if (!frame.ground && frame.landing > 0) {
    frame.landing = Math.max(0, frame.landing - dt / 2.4);
  }
  advanceFlight(frame, dt);
}
