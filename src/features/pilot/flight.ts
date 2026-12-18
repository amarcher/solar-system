import { rockyWorld, planetFlight } from './rockyWorld';
import { cloudWorld, weather } from './cloudWorld';
import { galilean } from './galileanSky';
import { advanceHop } from './moonHop';
import { advanceReturn, releaseReturn } from './dragonflyReturn';
import { advanceShore } from './coastalGuide';
import { descend, nearLander, titanFloor, titanFlight } from './titan';
import { peakDistance, summit } from './peak';
import { lunarRadius } from './tycho';
import { Matrix4, MathUtils, Quaternion, Vector3 } from 'three';
import { surfacePitch, type Aim, type Place } from './model';
import { siteUp, eyeHeight, groundHeight, toSite, toBody } from './relief';

// Preserve the eye above the rotating ice for the orbit sightline,
// including a flight away from the original landing site.
export function europaObserver(cruise?: Cruise) {
  if (!cruise) return siteUp.clone().multiplyScalar(eyeHeight('europa')).toArray();
  const up = new Vector3(0, 0, 1).applyQuaternion(new Quaternion().fromArray(cruise.orientation));
  return toBody(up, new Vector3()).multiplyScalar(1 + cruise.height).toArray();
}

export function canFly(place: Place) {
  return place.level === 'sky'
    ? planetFlight(place.planet)
    : place.level === 'surface' &&
        (place.moon === 'moon' || galilean(place.moon) || place.moon === 'titan');
}
export function launch(id: string, mare = false) {
  return {
    east: 0,
    south: 0,
    climb: 0,
    height: id === 'titan' ? titanFloor(0, 0, mare) + 1.65 : cloudWorld(id) ? 0.03 : rockyWorld(id) ? 0.00078 : eyeHeight(id) - 1,
    clearance:
      id === 'titan' ? (mare ? 3.8 : 9) : cloudWorld(id) ? 0.013 : id === 'europa' ? 0.00068 : 0.00078,
    speed: 0,
    throttle: 1,
    takeoff: 1,
    peak: false,
    slope: 0,
    moving: true,
    tilt: 0,
    orientation: [0, 0, 0, 1],
  };
}
export type Cruise = ReturnType<typeof launch>;
// The globe, the terrain tiles and the flight controller use different
// axes. Rotate the whole flight frame so takeoff preserves the landing site.
export function siteCruise(
  id: import('./relief').TerrainId,
  site: Vector3,
  bearing = new Vector3(-1, 0, 0),
  height?: number,
) {
  const up = toSite(site, new Vector3());
  const forward = toSite(bearing, new Vector3());
  const side = new Vector3().crossVectors(up, forward);
  // Directly under the parent or at its antipode, face local north.
  if (side.lengthSq() < 1e-8) side.crossVectors(up, toSite(new Vector3(0, 1, 0), forward));
  side.normalize();
  forward.crossVectors(side, up);
  const cruise = launch(id);
  cruise.orientation = new Quaternion()
    .setFromRotationMatrix(new Matrix4().makeBasis(forward, side, up))
    .toArray();
  cruise.moving = false;
  cruise.height = groundHeight(up, id) + (height ?? cruise.clearance);
  return cruise;
}

export function landingCruise(place: Place) {
  if (place.level === 'surface' && place.site && (galilean(place.moon) || place.moon === 'moon'))
    return siteCruise(place.moon, new Vector3().fromArray(place.site));
}

export function duneApproach(reduced: boolean): Aim {
  const base = { yaw: 0, pitch: 0, zoom: 1 };
  if (reduced) return { ...base, grounded: true };
  const cruise = launch('titan');
  Object.assign(cruise, { east: -14, south: 60, height: 36, moving: false });
  return {
    ...base,
    pitch: -0.34,
    cruise,
    descent: { elapsed: 0, duration: 7, startHeight: cruise.height, approach: true },
  };
}
export function landHere(aim: Aim, reduced: boolean): Aim {
  if (!aim.cruise || aim.mare || aim.grounded) return aim;
  // The renderer can sample the live aim once more before React publishes
  // the new entry. Pin its coordinates now so it cannot advance and recoil.
  releaseReturn(aim);
  aim.cruise.moving = false;
  aim.descent = undefined;
  if(nearLander(aim.cruise.east,aim.cruise.south)){
    return {...aim,cruise:{...aim.cruise,speed:0}};
  }
  const cruise = { ...aim.cruise, speed: 0 };
  const drop = cruise.height - titanFloor(cruise.east, cruise.south) - 1.65;
  const duration = MathUtils.clamp(Math.sqrt(Math.max(0, drop)) * 1.25, 1.4, 9);
  const next = {
    ...aim,
    cruise,
    descent: { elapsed: 0, duration, startHeight: cruise.height, approach: false },
  };
  if (reduced || drop < 0.001) descend(next, duration);
  return next;
}
export function adjustHeight(id: string, flight: Cruise, factor: number) {
  if (id === 'titan') {
    flight.clearance = MathUtils.clamp(flight.clearance * factor, 1.65, 180);
    return;
  }
  flight.clearance =
    cloudWorld(id)
      ? MathUtils.clamp(flight.clearance * factor, 0.006, 0.047)
      : MathUtils.clamp(
          flight.clearance * factor,
          id === 'europa' ? 0.0004 : flight.peak ? 18 / lunarRadius : 0.0005,
          0.018,
        );
}
export const moonSpeed = 0.009;
export function flightRate(id: string, clearance: number) {
  if (cloudWorld(id)) return weather[id].speed;
  if (id === 'moon')
    return MathUtils.lerp(0.0026, moonSpeed, MathUtils.smoothstep(clearance, 0.0005, 0.0022));
  return MathUtils.lerp(0.0022, moonSpeed, MathUtils.smoothstep(clearance, 0.0004, 0.0022));
}
const turn = new Quaternion(),
  step = new Quaternion(),
  axis = new Vector3();
export function advanceFlight(id: string, aim: Aim, seconds: number) {
  const f = aim.cruise!;
  const dt = Math.min(0.1, seconds);
  if (aim.hop) return advanceHop(aim, dt);
  if (id === 'titan' && aim.homeward) return advanceReturn(aim,dt);
  if (id === 'titan' && aim.descent) return descend(aim, dt);
  if (id === 'titan' && aim.shoreRun) return advanceShore(aim, dt);
  if (!f.moving) return;
  const planet = planetFlight(id);
  f.speed = MathUtils.damp(f.speed, f.throttle, 5, dt);
  if (f.tilt < 1) {
    const next = Math.min(1, f.tilt + dt / 1.1);
    const amount = MathUtils.smootherstep(next, 0, 1) - MathUtils.smootherstep(f.tilt, 0, 1);
    aim.pitch -= amount * (surfacePitch(!planet, 0, id) + (planet ? 0.15 : 0.21));
    f.tilt = next;
  }
  // A floor visit starts below cruise clearance. Rise in place before
  // engaging terrain following so the first frame doesn't jump.
  if (id === 'titan') {
    titanFlight(aim, dt);
    return;
  }
  if (f.takeoff < 1) {
    local.set(0, 0, 1).applyQuaternion(turn.fromArray(f.orientation));
    f.takeoff = Math.min(1, f.takeoff + dt / 1.2);
    const target = groundHeight(local, 'moon') + f.clearance;
    f.height = MathUtils.damp(f.height, target, 4, dt);
    return;
  }
  const travel = f.speed * dt;
  // Parallel transport keeps both the horizon and the user's chosen heading
  // continuous over the poles. No longitude coordinates or course corrections.
  turn.fromArray(f.orientation);
  const course = aim.course ?? aim.yaw;
  axis.set(-Math.sin(course), Math.cos(course), 0);
  let rate = flightRate(id, f.clearance);
  let detail = 0;
  if (f.peak) {
    local.set(0, 0, 1).applyQuaternion(turn);
    const edge = peakDistance(toBody(local, body));
    detail = MathUtils.smoothstep(edge, -1600, 640);
    const meters = f.clearance * lunarRadius;
    // Cross the flat approach faster, then slow over the massif. Lowering
    // the altitude also slows the pass for close inspection.
    const approach = MathUtils.smoothstep(body.distanceTo(summit) * lunarRadius, 2600, 7500);
    const speed = MathUtils.clamp(meters * (2.6 + 3.4 * approach), 55, 1800);
    rate = MathUtils.lerp(rate, speed / lunarRadius, detail);
  }
  let angle = travel * rate;
  if (id === 'mars' && aim.melasLeg) {
    const leg = aim.melasLeg;
    if (Math.abs(course - leg.yaw) > 1e-7) aim.melasLeg = undefined;
    else {
      // Brake over the last few kilometres and cap the final step so
      // even short routes end on the selected sample at any frame rate.
      angle = Math.min(leg.remaining, angle * Math.min(1, Math.sqrt(leg.remaining / .001)));
      leg.remaining -= angle;
      if (leg.remaining === 0) {
        f.moving = false;
        f.speed = 0;
        aim.melasLeg = undefined;
      }
    }
  }
  turn
    .multiply(step.setFromAxisAngle(axis, angle))
    .normalize()
    .toArray(f.orientation);
  if (planet) {
    f.height = MathUtils.damp(f.height, f.clearance, 1.55, dt);
    return;
  }
  local.set(0, 0, 1).applyQuaternion(turn);
  const terrain = galilean(id) ? id : 'moon';
  const europa = id === 'europa';
  // Sample a short stretch ahead so we ease over the rim and follow the
  // floor. Lunar boulders need more headroom than the smaller ice blocks.
  const here = groundHeight(local, terrain);
  if (f.peak) {
    const clearance = MathUtils.lerp(Math.max(0.0005, f.clearance), f.clearance, detail);
    const ahead = Math.max(10 / lunarRadius, rate * f.speed * 0.17);
    const probe = (distance: number) =>
      groundHeight(local.set(0, 0, 1).applyAxisAngle(axis, distance).applyQuaternion(turn), 'moon');
    const next = probe(ahead);
    const trend = probe(Math.max(100 / lunarRadius, ahead * 3));
    const incline = Math.atan2(trend - here, Math.max(100 / lunarRadius, ahead * 3));
    f.slope = MathUtils.damp(f.slope, detail * MathUtils.clamp(incline, -0.65, 0.65), 4, dt);
    f.height = Math.max(
      here + Math.max(18 / lunarRadius, clearance * 0.7),
      MathUtils.damp(f.height, 0.5 * (here + next) + clearance, 10, dt),
    );
    return;
  }
  let sum = 3 * here;
  for (let n = -1; n <= 3; n++) {
    if (!n) continue;
    local
      .set(0, 0, 1)
      .applyAxisAngle(axis, n * (europa ? 0.00022 : 0.00032))
      .applyQuaternion(turn);
    sum += (4 - Math.abs(n)) * groundHeight(local, terrain);
  }
  const target = sum / 12 + f.clearance;
  const response = 3 + 9 * MathUtils.smoothstep(f.tilt, 0.55, 1);
  f.height = Math.max(here + (europa ? 0.00034 : 0.00046), MathUtils.damp(f.height, target, response, dt));
}

// Transform the flight coordinates into the current rotating world basis.
const body = new Vector3();
const x = new Vector3(),
  y = new Vector3(),
  z = new Vector3(),
  local = new Vector3();
export function orientFlight(f: Cruise, up: Vector3, forward: Vector3) {
  z.copy(up);
  y.crossVectors(z, forward).normalize();
  x.crossVectors(y, z);
  turn.fromArray(f.orientation);
  local.set(0, 0, 1).applyQuaternion(turn);
  up.copy(x).multiplyScalar(local.x).addScaledVector(y, local.y).addScaledVector(z, local.z);
  local.set(1, 0, 0).applyQuaternion(turn);
  forward.copy(x).multiplyScalar(local.x).addScaledVector(y, local.y).addScaledVector(z, local.z);
}
