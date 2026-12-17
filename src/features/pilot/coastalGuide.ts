import { reflectionYaw, reflectionPitch } from './seaLight';
import { surfacePitch } from './model';
import { MathUtils } from 'three';
import { photographic, shore } from './kraken';
import type { Aim } from './model';

export type ShoreRun = {
  elapsed: number;
  duration: number;
  start: { east: number; south: number; height: number; yaw: number; pitch: number };
  course: number;
  speed: number;
  yawChange: number;
  distance: number;
};

// Probe the same quarter-metre surface used for flight. Reject shallow
// outcrops without a bank behind them and approaches over dry ground.
function bank(east: number, south: number, yaw: number, range: number) {
  const dx = -Math.sin(yaw),
    dz = -Math.cos(yaw);
  const sample = (d: number) => shore(east + d * dx, south + d * dz);
  for (let d = 0.5; d <= range; d += 0.5) {
    if (sample(d) < 0) continue;
    return Math.max(sample(d + 2), sample(d + 5), sample(d + 10)) > 0.8 ? d : Infinity;
  }
  return Infinity;
}
export function shoreline(aim: Aim, reduced: boolean): Aim | undefined {
  if (!aim.mare || !photographic || !aim.cruise) return;
  const f = aim.cruise;
  const { east, south, height } = f;
  if (shore(east, south) > -0.25) return;
  // Carry the incoming velocity through the turn. Bound this short
  // drift by the open water ahead even at high throttle.
  const course = aim.course ?? aim.yaw;
  let speed = f.moving ? f.speed * f.throttle * (6 + Math.sqrt(f.clearance) * 4) : 0;
  for (let d = 0.25; d < speed * 0.2 + 1; d += 0.25) {
    if (shore(east - d * Math.sin(course), south - d * Math.cos(course)) > -0.25) {
      speed = Math.max(0, (d - 1) * 5);
      break;
    }
  }
  let best = Infinity;
  let path: ShoreRun | undefined;
  for (let i = -24; i < 24; i++) {
    const yawChange = (i * Math.PI) / 24;
    const d = bank(east, south, aim.yaw + yawChange, 160);
    const score = d + Math.abs(yawChange) * 14;
    if (score >= best || d < 5) continue;
    best = score;
    const distance = Math.max(0, d - 7);
    path = {
      elapsed: 0,
      duration: Math.max(2.8, distance / 10 + 1.5, Math.abs(yawChange) * 1.7, (height - 2) / 2.2),
      start: { east, south, height, yaw: aim.yaw, pitch: aim.pitch },
      course,
      speed,
      yawChange,
      distance,
    };
  }
  if (!path) return;
  const next: Aim = {
    ...aim,
    course: undefined,
    glance: undefined,
    shoreRun: path,
    cruise: { ...f, moving: true, speed: 0, climb: 0, tilt: 1 },
  };
  if (reduced) advanceShore(next, path.duration);
  return next;
}
export function advanceShore(aim: Aim, dt: number) {
  const run = aim.shoreRun!;
  const f = aim.cruise!;
  run.elapsed = Math.min(run.duration, run.elapsed + dt);
  const t = run.elapsed / run.duration;
  const { start, yawChange, distance } = run;
  const heading = start.yaw + yawChange;
  const progress = MathUtils.smootherstep(t, 0, 1);
  const travel = distance * MathUtils.smootherstep(t, 0, 1);
  // The extra displacement begins with the incoming velocity and
  // decays to zero with zero slope well before the final hover.
  const drift = run.speed * run.elapsed * Math.max(0, 1 - run.elapsed / 1.8) ** 3;
  aim.yaw =
    start.yaw + yawChange * MathUtils.smootherstep(run.elapsed, 0, Math.max(1.5, Math.abs(yawChange) * 1.7));
  aim.pitch = MathUtils.lerp(start.pitch, 0.095 - Math.atan2(2.1, 7), progress);
  f.east = start.east - travel * Math.sin(heading) - drift * Math.sin(run.course);
  f.south = start.south - travel * Math.cos(heading) - drift * Math.cos(run.course);
  f.height = Math.max(shore(f.east, f.south) + 1.45, MathUtils.lerp(start.height, 2.1, progress));
  if (t === 1) releaseShore(aim);
}

export function releaseShore(aim: Aim) {
  if (!aim.shoreRun) return;
  aim.shoreRun = undefined;
  aim.cruise!.moving = false;
  aim.cruise!.speed = 0;
}

// Report only coarse changes while connected. A view direction is not
// evidence that a particular reflection is visible through the haze.
export function coastContext(aim: Aim) {
  if (!aim.mare || !photographic) return '';
  if (aim.shoreRun)
    return 'Guided shoreline approach. Wait for arrival before describing the waterline. Drag or hover cancels.';
  const { east = 0, south = 0, height = 1.65 } = aim.cruise ?? {};
  if (shore(east, south) >= 0)
    return 'Above land in the coastal model. Steer back over the liquid to approach a shore.';
  const distance = bank(east, south, aim.yaw, 38);
  if (
    distance <= 12 &&
    height < 6 &&
    Math.abs(aim.pitch - 0.095 + Math.atan2(height, distance)) < aim.zoom * 0.42
  )
    return 'Close to the waterline. Invite the visitor to pick a crack in the rock and see how long the sheen lingers after a wave recedes. The rock layers, waves and drainage are artistic choices, not Cassini observations.';
  if (Number.isFinite(distance))
    return 'A modeled bank lies ahead along this heading. Offer “take me to the shore” to hover nearby.';
  if (
    Math.cos(aim.yaw - reflectionYaw) > Math.cos(0.32 * aim.zoom) &&
    Math.abs(surfacePitch(true, aim.pitch, 'titan') - reflectionPitch) < 0.35 * aim.zoom
  )
    return 'Facing the direction of the modeled solar reflection. Cassini saw sunlight glint off Kraken Mare in near-infrared light (NASA PIA18432). Offer “show me Cassini’s glint” for the actual observation.';
  return 'Over liquid. Offer “take me to the shore” to seek a nearby bank.';
}
