import { MathUtils, Quaternion, Vector3 } from 'three';
import { duneHeight, lander } from '../pilot/titan';

export const scoutDuration = 28;
export const scoutNote =
  'An imagined scouting loop over Titan’s dunes. Flight path, speed, disturbed sand, blade blur and sound are illustrative. Dragonfly returns to its starting tracks.';
export const pad = new Vector3(lander.x, duneHeight(lander.x, lander.z) - 0.024, lander.z);
const up = new Vector3(0, 1, 0);
export const parkedPose = new Quaternion()
  .setFromUnitVectors(up, new Vector3(-0.025, 1, -0.14).normalize())
  .multiply(new Quaternion().setFromAxisAngle(up, lander.yaw));

export function scoutFlight(bearing: number, fixed: boolean) {
  return {
    guide: false,
    stopAtTop: false,
    wash: undefined as { seconds: number; strength: number } | undefined,
    bearing,
    fixed,
    seconds: 0,
    normal: new Vector3(),
    yaw: new Quaternion(),
    position: pad.clone(),
    rotation: parkedPose.clone(),
    height: 0,
    blur: 0,
    follow: 0,
  };
}
export type ScoutFlight = ReturnType<typeof scoutFlight>;

// One continuous loop in the half-plane away from the starting observer.
// Leave the skids perpendicular to the slope until clear of the surface.
// Keep an open view of the flank like a multirotor translating sideways.
export function sampleScout(f: ScoutFlight, seconds: number) {
  const t = MathUtils.clamp(seconds, 0, scoutDuration);
  f.seconds = t;
  const edge = Math.min(t, scoutDuration - t);
  const lift = MathUtils.smootherstep(edge, 2.1, 5.75);
  const climb = MathUtils.smootherstep(edge, 4.65, 10.4);
  const lead = MathUtils.smootherstep(edge, 4.1, 9.8);
  const arc = 2 * Math.PI * MathUtils.smootherstep(t, 4.3, 23.7);
  const c = Math.cos(f.bearing),
    s = Math.sin(f.bearing);
  const out = 4 * lead + 7 * (1 - Math.cos(arc));
  const side = 5.9 * Math.sin(arc);
  const x = pad.x + s * out + c * side,
    z = pad.z + c * out - s * side;
  const floor = duneHeight(x, z) - 0.024;
  const h = 1.65 * lift + climb * (1.35 + 0.18 * out);
  f.position.set(x, MathUtils.lerp(pad.y, floor, lift) + h, z);
  f.height = h;
  f.follow = MathUtils.smootherstep(edge, 1.3, 8);
  f.blur = MathUtils.smootherstep(edge, 0.78, 1.84);
  // Tilt toward horizontal acceleration, including entry and braking.
  const u = MathUtils.clamp((t - 4.3) / 19.4, 0, 1);
  const w = (2 * Math.PI * 30 * u ** 2 * (1 - u) ** 2) / 19.4;
  const dw = (2 * Math.PI * 60 * u * (1 - u) * (1 - 2 * u)) / 19.4 ** 2;
  const r = MathUtils.clamp((edge - 4.1) / 5.7, 0, 1);
  const approach = (4 * 60 * r * (1 - r) * (1 - 2 * r)) / 5.7 ** 2;
  const forward = approach + 7 * (Math.cos(arc) * w * w + Math.sin(arc) * dw);
  const across = 5.9 * (Math.cos(arc) * dw - Math.sin(arc) * w * w);
  const normal = f.normal.set(s * forward + c * across, 10, c * forward - s * across).normalize();
  f.rotation
    .setFromUnitVectors(up, normal)
    .multiply(f.yaw.setFromAxisAngle(up, lander.yaw + 0.32 * Math.sin(arc)));
  f.rotation.slerp(parkedPose, 1 - MathUtils.smootherstep(h, 0.12, 2.25));
  return f;
}

export const summit = scoutDuration / 2;
export function scoutLeg(seconds: number) {
  return seconds < summit ? 'out' : seconds < 21 ? 'turn' : 'home';
}

// Use the rendered flight clock even if a frame spans the requested stop.
// No wall timer can fire after a seek, departure or visit to another world.
export function advanceScout(f: ScoutFlight, dt: number) {
  const before = scoutLeg(f.seconds);
  const t = f.seconds + Math.min(dt, 0.08);
  if (f.stopAtTop && t >= summit) {
    // The old render may run again before React publishes the paused pose.
    sampleScout(f, summit);
    return 'hold';
  }
  sampleScout(f, t);
  if (f.seconds >= scoutDuration) return 'land';
  if (scoutLeg(f.seconds) !== before) return 'leg';
}

export function scoutRequest(q: string) {
  if (
    /^(?:fly|launch) dragonfly(?: over (?:the )?dunes)?$|^(?:start|show me|replay) (?:the )?(?:dragonfly flight|scouting flight)$|^(?:let's see|watch|show me) dragonfly (?:fly|take off)$/.test(
      q,
    )
  )
    return 'launch';
  if (/^(pause|resume) (?:the )?(?:dragonfly flight|scouting flight|flight)$/.test(q))
    return q.startsWith('pause') ? 'pause' : 'resume';
}
