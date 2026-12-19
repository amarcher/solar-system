import { Quaternion, Vector3 } from 'three';

/**
 * Room placement for the AR solar system.
 *
 * The scene keeps its normal units (Sun at the origin, Neptune ~37 units out).
 * Instead of shrinking the scene, the viewer's origin is scaled up, which
 * leaves every world-space shader and position store untouched. Flying to a
 * planet is the same trick in motion: the origin shrinks and slides until the
 * planet is large and right in front of the viewer.
 */

/** Scene units per real metre in the room view: 40 puts Pluto's orbit one metre from the Sun. */
export const UNITS_PER_METER = 40;

// Add 12 mm of apparent radius at tabletop scale. Fade the same allowance
// out of the mesh, label and hit surface before reaching the local moons.
export const ROOM_RADIUS_BOOST = 0.012 * UNITS_PER_METER;

export interface Placement {
  /** Horizontal distance from the viewer's head, in metres. */
  distance: number;
  /** How far below eye level, in metres. */
  drop: number;
}

/** In the headset: the Sun floats at chest height, a step and a half away. */
export const ROOM_PLACEMENT: Placement = { distance: 1.4, drop: 0.45 };
// A plain arrival uses a slightly higher tabletop so the near planets
// clear the control strip. Links keep their existing presentation.
export const ARRIVAL_PLACEMENT:Placement={distance:ROOM_PLACEMENT.distance,drop:.33};

/** Give the visitor a view across the near side of Saturn’s orbit.
 * Rotate the whole tabletop once, leaving the clock and every orbit
 * untouched. Saturn then moves naturally from left to right. */
export function arrivalTurn(forward: Vector3, saturn: Vector3, out=new Quaternion()) {
  if (saturn.x*saturn.x+saturn.z*saturn.z<1e-8) return out.identity();
  const heading=forward.x*forward.x+forward.z*forward.z<1e-6?0:Math.atan2(-forward.x,-forward.z);
  const azimuth=Math.atan2(saturn.z,saturn.x);
  return out.setFromAxisAngle(new Vector3(0,1,0),heading+azimuth-Math.PI/2-.42);
}
/** On a flat screen: far enough back to see the whole system. */
export const PREVIEW_PLACEMENT: Placement = { distance: 1.5, drop: 0.55 };
/** After flying to a body in the headset: just below eye level, out of arm's reach. */
export const FOCUS_PLACEMENT: Placement = { distance: 1.6, drop: 0.15 };
/** On a flat screen the camera looks down, so the body sits lower to stay centred. */
export const PREVIEW_FOCUS_PLACEMENT: Placement = { distance: 1.5, drop: 0.55 };

/** How big a body looks after flying to it: 70 cm across, whatever its size in the scene. */
export const FOCUS_RADIUS_METERS = 0.35;

/** Scene units per metre that make a body of the given scene radius look that big. */
export const focusScale = (radius: number) => radius / FOCUS_RADIUS_METERS;

const flat = new Vector3();

/**
 * The point in the room, in metres, that sits in front of the viewer.
 * `head` and `forward` are in the origin's own space.
 */
export function anchorInFront(head: Vector3, forward: Vector3, placement: Placement, target = new Vector3()): Vector3 {
  flat.set(forward.x, 0, forward.z);
  // Looking straight up or down gives no heading; fall back to the default view direction.
  if (flat.lengthSq() < 1e-6) flat.set(0, 0, -1);
  flat.normalize();
  return target.copy(head).addScaledVector(flat, placement.distance).setY(head.y - placement.drop);
}

/** A way of looking at the scene: `focus` (scene units) is shown at `anchor` (room metres). */
export interface View {
  /** Scene units per real metre. */
  scale: number;
  focus: Vector3;
  anchor: Vector3;
  /** How the scene is turned and tipped about the anchor, from the way it lies in the scene to the way it lies in the room. */
  turn: Quaternion;
}

export const createView = (): View => ({ scale: UNITS_PER_METER, focus: new Vector3(), anchor: new Vector3(), turn: new Quaternion() });

export function copyView(from: View, to: View): View {
  to.scale = from.scale;
  to.turn.copy(from.turn);
  to.focus.copy(from.focus);
  to.anchor.copy(from.anchor);
  return to;
}

const offset = new Vector3();
const back = new Quaternion();
const swing = new Quaternion();
const roll = new Quaternion();

/**
 * The view part-way through a flight. Scale changes by equal ratios over time,
 * and the focus moves in step with it, so the destination glides steadily
 * towards its resting place instead of swinging out wide.
 */
export function blendViews(from: View, to: View, progress: number, out: View): View {
  out.scale = Math.exp(Math.log(from.scale) + (Math.log(to.scale) - Math.log(from.scale)) * progress);
  const zoom = to.scale - from.scale;
  const weight = Math.abs(zoom) < from.scale * 1e-3 ? progress : (out.scale - from.scale) / zoom;
  out.focus.lerpVectors(from.focus, to.focus, weight);
  out.anchor.lerpVectors(from.anchor, to.anchor, progress);
  out.turn.slerpQuaternions(from.turn, to.turn, progress);
  return out;
}

/** Something a flight must not pass through: a body's centre and radius, in scene units. */
export interface Obstacle {
  centre: Vector3;
  radius: number;
}

/** A flight keeps this many radii from the centre of anything it passes, where its two ends allow. */
const CLEARANCE_RADII = 1.8;
/** The route is planned a little wider than that, because everything moves on while the flight is under way. */
const PLANNING_MARGIN = 1.25;
const ARC_SAMPLES = 96;
/** Sideways swings to try, in multiples of the size of whatever is in the way. */
const ARC_REACH = [1.5, 3, 6, 12];

const sample = createView();
const viewer = new Vector3();
const previous = new Vector3();
const step = new Vector3();
const nearest = new Vector3();
const chord = new Vector3();
const side = new Vector3();
const candidate = new Vector3();
const flightStart = new Vector3();
const flightEnd = new Vector3();
const UP = new Vector3(0, 1, 0);

/**
 * The view part-way through a flight that swings out by `arc` (scene units) on
 * the way. The swing follows how far the viewer has travelled, not how long
 * the flight has run: widest half way there, none at either end. `head` is the
 * viewer's head in room metres.
 */
export function flightView(from: View, to: View, progress: number, arc: Vector3, head: Vector3, out: View): View {
  // Do not subtract a distant departure point back out of the result.
  // At the endpoint the moving destination is already the exact view.
  if (progress >= 1) return copyView(to, out);
  if (progress <= 0) return copyView(from, out);
  blendViews(from, to, progress, out);
  if (arc.lengthSq() === 0) return out;
  scenePosition(from, head, flightStart);
  scenePosition(to, head, flightEnd);
  chord.subVectors(flightEnd, flightStart);
  const length = chord.lengthSq();
  if (length < 1e-12) return out;
  const travelled = Math.min(Math.max(scenePosition(out, head, viewer).sub(flightStart).dot(chord) / length, 0), 1);
  out.focus.addScaledVector(arc, Math.sin(Math.PI * travelled));
  return out;
}

/** How close the straight line from `a` to `b` comes to `point`. */
function reachOfSegment(a: Vector3, b: Vector3, point: Vector3): number {
  step.subVectors(b, a);
  const length = step.lengthSq();
  const along = length < 1e-12 ? 0 : Math.min(Math.max(nearest.subVectors(point, a).dot(step) / length, 0), 1);
  return nearest.copy(a).addScaledVector(step, along).distanceTo(point);
}

/** An obstacle, with how far a particular flight must stay from its centre, in scene units. */
export interface Hazard extends Obstacle {
  keepOut: number;
  /** The route is planned to pass this far out instead, where the flight's ends allow, as everything moves on meanwhile. */
  planOut: number;
}

/**
 * What a flight has to keep clear of, worked out once at take-off. A flight that starts or ends close beside a
 * body cannot keep the full distance from it, only not come closer; one that starts or ends inside a body is
 * past helping. `head` is the viewer's head in room metres.
 */
export function hazardsFor(from: View, to: View, head: Vector3, obstacles: Obstacle[]): Hazard[] {
  scenePosition(from, head, flightStart);
  scenePosition(to, head, flightEnd);
  return obstacles.flatMap(({ centre, radius }): Hazard[] => {
    const nearestEnd = Math.min(flightStart.distanceTo(centre), flightEnd.distanceTo(centre));
    if (nearestEnd <= radius) return [];
    const most = nearestEnd * 0.95;
    return [{ centre, radius, keepOut: Math.min(radius * CLEARANCE_RADII, most), planOut: Math.min(radius * CLEARANCE_RADII * PLANNING_MARGIN, most) }];
  });
}

/**
 * How badly a flight with this swing crowds what it passes: the worst shortfall, in radii of the body crowded,
 * and that body's radius. Zero when the way is clear. The viewer covers most of the distance in a small part
 * of the flight, so the stretches between samples are checked, not just the samples.
 */
function crowding(from: View, to: View, head: Vector3, arc: Vector3, hazards: Hazard[], out = { shortfall: 0, radius: 0 }) {
  out.shortfall = 0;
  out.radius = 0;
  scenePosition(from, head, previous);
  for (let index = 1; index <= ARC_SAMPLES; index++) {
    const current = scenePosition(flightView(from, to, index / ARC_SAMPLES, arc, head, sample), head, new Vector3());
    for (const hazard of hazards) {
      const shortfall = (hazard.planOut - reachOfSegment(previous, current, hazard.centre)) / hazard.radius;
      if (shortfall > out.shortfall) { out.shortfall = shortfall; out.radius = hazard.radius; }
    }
    previous.copy(current);
  }
  return out;
}

/**
 * How far a flight should swing out, in scene units, so the viewer never
 * passes through a body on the way. A clear straight flight is left straight.
 * Otherwise the flight rises over the plane the planets lie in, or failing
 * that goes round to one side. `head` is the viewer's head in room metres.
 */
export function arcAround(from: View, to: View, head: Vector3, hazards: Hazard[], out = new Vector3()): Vector3 {
  out.set(0, 0, 0);
  const start = scenePosition(from, head, new Vector3());
  const end = scenePosition(to, head, new Vector3());
  const straight = crowding(from, to, head, out, hazards);
  if (straight.shortfall === 0) return out;
  side.subVectors(end, start).cross(UP);
  if (side.lengthSq() < 1e-9) side.set(1, 0, 0);
  side.normalize();
  const directions = [UP, side.clone(), side.clone().negate(), new Vector3(0, -1, 0)];
  let least = straight.shortfall;
  const tried = { shortfall: 0, radius: 0 };
  for (const reach of ARC_REACH) {
    for (const direction of directions) {
      candidate.copy(direction).multiplyScalar(straight.radius * reach);
      crowding(from, to, head, candidate, hazards, tried);
      if (tried.shortfall === 0) return out.copy(candidate);
      // Nothing may clear everything; the swing that crowds least is kept.
      if (tried.shortfall < least) { least = tried.shortfall; out.copy(candidate); }
    }
  }
  return out;
}

const away = new Vector3();

/**
 * Bodies keep moving while a flight is under way, so the route planned at
 * take-off can drift into one. This is the push, in scene units, that takes
 * the viewer back out of anything they have come too close to. Zero when all is clear.
 */
export function keepClear(viewerNow: Vector3, hazards: Hazard[], out = new Vector3()): Vector3 {
  out.set(0, 0, 0);
  for (const { centre, keepOut } of hazards) {
    away.copy(viewerNow).add(out).sub(centre);
    const distance = away.length();
    if (distance >= keepOut) continue;
    if (distance < 1e-6) away.copy(UP);
    else away.divideScalar(distance);
    out.addScaledVector(away, keepOut - distance);
  }
  return out;
}

/** Where the viewer's origin must sit to give this view. */
export function originForView(view: View, target = new Vector3()): Vector3 {
  offset.copy(view.anchor).applyQuaternion(back.copy(view.turn).invert());
  return target.copy(view.focus).addScaledVector(offset, -view.scale);
}

/** A point of the room, in metres, as a point of the scene under this view. */
export function scenePosition(view: View, roomPoint: Vector3, target = new Vector3()): Vector3 {
  return target.copy(roomPoint).sub(view.anchor).applyQuaternion(back.copy(view.turn).invert()).multiplyScalar(view.scale).add(view.focus);
}

/** Where a point of the scene appears in the room, in metres, under this view. */
export function roomPosition(view: View, scenePoint: Vector3, target = new Vector3()): Vector3 {
  return target.copy(scenePoint).sub(view.focus).divideScalar(view.scale).applyQuaternion(view.turn).add(view.anchor);
}

/** The scene can be shrunk to a tabletop model or grown until a small moon fills the room. */
export const SCALE_LIMITS = [0.01, 200];
/** Hands closer together than this, in metres, are too close to judge a stretch or a twist from. */
const MIN_SPREAD_METERS = 0.05;

/** Wrists wobble while the hands do something else; a roll smaller than this, in radians, is ignored. */
const ROLL_SLACK = 0.12;

/** Where the viewer is holding the scene: one pinching hand, or two. */
export interface Grab {
  /** The hand, or the point midway between two, in room metres. */
  centre: Vector3;
  /** The distance between two hands in metres; zero with one hand. */
  spread: number;
  /** Which way the line from the first hand to the second runs. */
  direction: Vector3;
  /** How far both wrists have rolled about that line since they took hold, in radians. */
  roll: number;
}

export const createGrab = (): Grab => ({ centre: new Vector3(), spread: 0, direction: new Vector3(1, 0, 0), roll: 0 });

export function measureGrab(first: Vector3, second: Vector3 | null, roll: number, out: Grab): Grab {
  out.roll = second ? roll : 0;
  if (!second) {
    out.centre.copy(first);
    out.spread = 0;
    return out;
  }
  out.centre.addVectors(first, second).multiplyScalar(0.5);
  out.spread = first.distanceTo(second);
  if (out.spread > 1e-6) out.direction.subVectors(second, first).divideScalar(out.spread);
  return out;
}

/** How far a hand has rolled about an axis, in radians, between two of its orientations. */
export function rollAbout(axis: Vector3, from: Quaternion, to: Quaternion): number {
  roll.copy(from).invert().premultiply(to);
  const angle = 2 * Math.atan2(roll.x * axis.x + roll.y * axis.y + roll.z * axis.z, roll.w);
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/**
 * The roll both wrists agree on. One wrist turning alone, or the two turning
 * opposite ways, is not a deliberate move; nor is a slight wobble.
 */
export function sharedRoll(first: number, second: number): number {
  if (first * second <= 0) return 0;
  const least = Math.min(Math.abs(first), Math.abs(second));
  return Math.sign(first) * Math.max(least - ROLL_SLACK, 0);
}

/**
 * The view after the viewer has dragged the scene by hand. Whatever was under
 * the hands when they took hold stays under them: one hand slides the scene;
 * two hands also stretch it bigger or smaller, and turn it whichever way the
 * line between them turns. Rolling both wrists forward or back tips it over.
 */
export function dragView(start: View, from: Grab, to: Grab, out: View): View {
  const twoHands = from.spread > MIN_SPREAD_METERS && to.spread > MIN_SPREAD_METERS;
  const scale = Math.min(Math.max(twoHands ? start.scale * from.spread / to.spread : start.scale, SCALE_LIMITS[0]), SCALE_LIMITS[1]);
  if (twoHands) swing.setFromAxisAngle(to.direction, to.roll - from.roll).multiply(roll.setFromUnitVectors(from.direction, to.direction));
  else swing.identity();
  offset.copy(from.centre).sub(start.anchor).applyQuaternion(swing).multiplyScalar(start.scale / scale);
  out.anchor.copy(to.centre).sub(offset);
  out.focus.copy(start.focus);
  out.scale = scale;
  out.turn.copy(start.turn).premultiply(swing).normalize();
  return out;
}

/**
 * Full space hides the room, so it only holds while the viewer stays on the
 * spot where they switched it on. `radius` is how far they can lean or shuffle;
 * over the next `edge` metres the room comes back.
 */
export const SAFE_SPOT = { radius: 0.45, edge: 0.3 };

/** How much of the room shows through full space, from 0 (none) to 1 (all), for a viewer this far from their spot. */
export function roomReveal(strayedMeters: number): number {
  const t = Math.min(Math.max((strayedMeters - SAFE_SPOT.radius) / SAFE_SPOT.edge, 0), 1);
  return t * t * (3 - 2 * t);
}
