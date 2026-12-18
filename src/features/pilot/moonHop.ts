import { MathUtils, Quaternion, Vector3 } from 'three';
import type { Companion } from './galileanSky';
import { surfacePitch, type Aim } from './model';
import { groundHeight, toSite } from './relief';

// Keep only plain data in history. Rotate the original tangent frame along
// the short great circle, including on tracks that cross the pole.
export function planHop(aim: Aim, id: Companion, site: number[]) {
  const f = aim.cruise!;
  const start = [...f.orientation];
  const end = toSite(new Vector3().fromArray(site), new Vector3());
  const clearance = id === 'europa' ? 0.00034 : 0.00046;
  const finish = groundHeight(end, id) + f.clearance;
  const frame = new Quaternion().fromArray(start);
  const local = end.applyQuaternion(frame.clone().invert());
  const angle = Math.atan2(Math.hypot(local.x, local.y), local.z);
  const bearing = Math.atan2(local.y, local.x);
  const axis = new Vector3(-Math.sin(bearing), Math.cos(bearing), 0);
  const turn = Math.atan2(Math.sin(bearing - aim.yaw), Math.cos(bearing - aim.yaw));
  const duration = MathUtils.clamp(2.6 + angle * 200 + Math.abs(turn), 3, 14);
  // Solve for a smooth arch over all intervening high points before departure.
  // The climb begins before forward travel and eases out at both ends.
  const samples = Math.max(48, Math.ceil(angle / 0.00006));
  let lift = Math.min(0.0025, angle * 0.14);
  for (let i = 1; i < samples; i++) {
    const t = i / samples;
    const u = MathUtils.smootherstep(t, 0, 1);
    const up = local
      .set(0, 0, 1)
      .applyAxisAngle(axis, angle * u)
      .applyQuaternion(frame);
    const floor = groundHeight(up, id) + clearance;
    lift = Math.max(lift, (floor - MathUtils.lerp(f.height, finish, u)) / arch(t));
  }
  return {
    id,
    start,
    axis: axis.toArray(),
    angle,
    turn,
    duration,
    clearance,
    lift,
    finish,
    height: f.height,
    yaw: aim.yaw,
    pitch: aim.pitch,
    elapsed: 0,
  };
}
function arch(t: number) {
  return 1 - Math.cos(Math.PI * t) ** 6;
}

export function stopHop(aim: Aim) {
  if (!aim.hop) return;
  aim.hop = undefined;
  Object.assign(aim.cruise!, { moving: false, speed: 0, tilt: 0 });
}

export function advanceHop(aim: Aim, dt: number) {
  const h = aim.hop!;
  const f = aim.cruise!;
  h.elapsed += dt;
  const t = Math.min(1, h.elapsed / h.duration);
  const u = MathUtils.smootherstep(t, 0, 1);
  const q = new Quaternion()
    .fromArray(h.start)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3().fromArray(h.axis), h.angle * u));
  q.toArray(f.orientation);
  const floor = groundHeight(new Vector3(0, 0, 1).applyQuaternion(q), h.id);
  f.height = Math.max(
    floor + h.clearance,
    MathUtils.lerp(h.height, h.finish, u) + h.lift * arch(t),
  );
  aim.yaw = h.yaw + h.turn * MathUtils.smootherstep(t, 0, 0.48);
  const base = surfacePitch(true, 0, h.id);
  aim.pitch = MathUtils.lerp(h.pitch, 0.11 - base, u) - 0.19 * arch(t);
  if (t === 1) stopHop(aim);
}
