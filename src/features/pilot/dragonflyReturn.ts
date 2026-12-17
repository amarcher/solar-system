import { MathUtils, type Ray } from 'three';
import type { Aim } from './model';
import { duneHeight, flightFloor, lander } from './titan';

const ease = (t: number) => MathUtils.smootherstep(t, 0, 1);
const bearing = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const stop = 6.5;
const arch = (progress: number) => 1 - Math.cos(Math.PI * progress) ** 6;
const brake = 0.8;

export interface DuneSite {
  x: number;
  z: number;
}

// The rendered sand adds centimetre ripples and small stones. Pick the
// underlying bed used by the flight controller, in the same local metres.
export function duneHit(ray: Ray): DuneSite | undefined {
  const { origin, direction } = ray;
  const gap = (d: number) =>
    origin.y + d * direction.y - duneHeight(origin.x + d * direction.x, origin.z + d * direction.z);
  for (let d = 0.25; d <= 250; d += 0.25) {
    if (gap(d) > 0) continue;
    let low = d - 0.25,
      high = d;
    for (let i = 0; i < 10; i++) {
      const mid = (low + high) / 2;
      if (gap(mid) > 0) low = mid;
      else high = mid;
    }
    const x = origin.x + high * direction.x,
      z = origin.z + high * direction.z;
    if (Math.hypot(x - origin.x, z - origin.z) < 2 || Math.hypot(x - lander.x, z - lander.z) < stop) return;
    return { x, z };
  }
}

// Coast to rest on the incoming course while turning to face the landed
// craft. Stop on the near side so the approach never crosses its rotors.
export function planReturn(aim: Aim, site?: DuneSite) {
  const f = aim.cruise!;
  const course = aim.course ?? aim.yaw;
  const speed = f.moving ? f.speed * f.throttle * (6 + Math.sqrt(f.clearance) * 4) : 0;
  // A low pass toward a dune or the rotorcraft may have less room
  // to coast than a normal stop. Brake early on the incoming heading.
  let drift = (speed * brake) / 3;
  for (let d = 0.1; d <= drift; d += 0.1) {
    if (flightFloor(f.east - d * Math.sin(course), f.south - d * Math.cos(course)) > f.height - 1.5) {
      drift = Math.max(0, d - 0.1);
      break;
    }
  }
  const dx = -Math.sin(course) * drift,
    dz = -Math.cos(course) * drift;
  const x = f.east + dx - lander.x,
    z = f.south + dz - lander.z;
  const radius = Math.hypot(x, z);
  const yaw = site
    ? Math.atan2(f.east + dx - site.x, f.south + dz - site.z)
    : radius < 0.001
      ? aim.yaw
      : Math.atan2(x, z);
  const turn = bearing(yaw - aim.yaw);
  const targetX = site?.x ?? lander.x + Math.sin(yaw) * stop,
    targetZ = site?.z ?? lander.z + Math.cos(yaw) * stop;
  const finish = duneHeight(targetX, targetZ) + 1.65;
  const distance = Math.hypot(f.east + dx - targetX, f.south + dz - targetZ);
  // A landed visitor beside a boom can start below the conservative
  // flight envelope. Rise in place before beginning the crossing.
  const departure = Math.max(f.height, flightFloor(f.east + dx, f.south + dz) + 1.45);
  const turnTime = Math.max(brake, Math.abs(turn) * 0.84, departure - f.height);
  // Solve for the lift that clears the intervening dunes. Sample in
  // time, concentrating probes where the flight slows at either end.
  let lift = Math.min(40, distance * 0.07);
  const steps = MathUtils.clamp(Math.ceil(distance * 2), 32, 1024);
  for (let i = 1; i < steps; i++) {
    const u = i / steps;
    const t = ease(u);
    const floor = flightFloor(
      MathUtils.lerp(f.east + dx, targetX, t),
      MathUtils.lerp(f.south + dz, targetZ, t),
    );
    const deficit = floor + 1.45 - MathUtils.lerp(departure, finish, t);
    lift = Math.max(lift, deficit / arch(u));
  }
  const duration = Math.max(
    2.8,
    Math.sqrt(distance) * 0.78,
    Math.sqrt(Math.abs(f.height - finish)) * 1.25,
    lift * 0.48,
  );
  return {
    toSite: !!site,
    elapsed: 0,
    turnTime,
    departure,
    duration,
    turn,
    dx,
    dz,
    start: { x: f.east, z: f.south, y: f.height, yaw: aim.yaw, pitch: aim.pitch, zoom: aim.zoom },
    targetX,
    targetZ,
    finish,
    lift,
  };
}

export function releaseReturn(aim: Aim) {
  if (!aim.homeward) return;
  aim.homeward = undefined;
  const f = aim.cruise!;
  f.speed = f.climb = 0;
  f.moving = false;
}

export function advanceReturn(aim: Aim, dt: number) {
  const path = aim.homeward!;
  const f = aim.cruise!;
  const { start, turnTime, duration, turn, targetX, targetZ, finish } = path;
  path.elapsed = Math.min(turnTime + duration, path.elapsed + dt);
  const drift = 1 - Math.max(0, 1 - path.elapsed / brake) ** 3;
  const rotation = ease(path.elapsed / turnTime);
  const progress = Math.max(0, (path.elapsed - turnTime) / duration);
  const t = ease(progress);
  f.east = MathUtils.lerp(start.x + drift * path.dx, targetX, t);
  f.south = MathUtils.lerp(start.z + drift * path.dz, targetZ, t);
  // Climb above the roughness on long trips and descend gradually on
  // final approach. Use the same safety floor as free flight.
  const distance = Math.hypot(f.east - lander.x, f.south - lander.z);
  const ground = flightFloor(f.east, f.south);
  // Reach cruise height before reaching cruise speed. Keep a broad
  // plateau above the high crests even on kilometre-long returns.
  const arc = arch(progress);
  const altitude = MathUtils.lerp(path.departure, finish, t) + path.lift * arc;
  f.height =
    path.departure > start.y && rotation < 1
      ? MathUtils.lerp(start.y, path.departure, rotation)
      : Math.max(ground + 1.45, altitude);
  aim.yaw = start.yaw + rotation * turn;
  // On a site approach look down the flight path, easing out to a
  // level view at touchdown instead of pitching straight down.
  const sight = path.toSite
    ? Math.atan2(finish - f.height, 8 + Math.hypot(targetX - f.east, targetZ - f.south)) - 0.095
    : Math.atan2(duneHeight(lander.x, lander.z) + 0.8 - f.height, distance);
  aim.pitch = MathUtils.lerp(start.pitch, 0.095 + sight, rotation);
  aim.zoom = MathUtils.lerp(start.zoom, 1, rotation);
  if (path.elapsed === turnTime + duration) {
    releaseReturn(aim);
    f.height = finish;
    f.tilt = 0;
    f.clearance = 9;
    aim.grounded = true;
  }
}
