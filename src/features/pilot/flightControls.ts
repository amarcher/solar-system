import { MathUtils } from 'three';
import { reflectionYaw, reflectionPitch } from './seaLight';
import { surfacePitch, type Aim } from './model';

const bearings = {
  'look-left': Math.PI / 2,
  'look-right': -Math.PI / 2,
  'look-behind': Math.PI,
  'look-ahead': 0,
};
// Northward distances from the opening shot in the illustrated sea.
export const passages = {
  headland: 940,
  basin: 1500,
  islands: 2260,
  narrows: 2810,
};
export type Passage = keyof typeof passages;
export const passageStops = Object.keys(passages) as Passage[];
export const passageName = (stop: Passage) => stop[0].toUpperCase() + stop.slice(1);
export function isPassage(value: unknown): value is Passage {
  return typeof value === 'string' && Object.hasOwn(passages, value);
}

type Glance = keyof typeof bearings | 'look-glint';
export type FlightControl = Passage | Glance | 'higher' | 'lower' | 'faster' | 'slower';

export function isFlightControl(value: unknown): value is FlightControl {
  return (
    typeof value === 'string' &&
    (isPassage(value) || value === 'look-glint' || Object.hasOwn(bearings, value) || ['higher', 'lower', 'faster', 'slower'].includes(value))
  );
}

// Only accept complete requests. Keep time, steering and camera commands distinct.
export function flightControl(command: string): FlightControl | undefined {
  const passage = /^(?:show (?:me|us)|take (?:me|us) to|jump to|fly (?:to|over|through)) (?:the )?(headland|basin|islands|narrows)(?: (?:of|on|in) kraken mare)?$/.exec(command)?.[1];
  if (isPassage(passage)) return passage;
  if (/^(?:look (?:at|toward|towards)|face|turn (?:to|toward|towards)) (?:the )?(?:(?:sun ?)?glint|sun['’]s reflection|reflection)$/.test(command)) return 'look-glint';
  if (/^look (?:to (?:the |our |my )?)?left$/.test(command)) return 'look-left';
  if (/^look (?:to (?:the |our |my )?)?right$/.test(command)) return 'look-right';
  if (/^look (?:back|behind(?: me| us)?)$/.test(command)) return 'look-behind';
  if (/^(?:look (?:straight )?(?:ahead|forward|forwards)|face forward)$/.test(command)) return 'look-ahead';
  const change = /^(?:fly |go )?(?:a (?:little |bit ))?(higher|lower|faster|slower)$/.exec(command)?.[1];
  if (isFlightControl(change)) return change;
  if (/^slow (?:the flight |us )?down$/.test(command)) return 'slower';
  if (/^speed (?:the flight |us )?up$/.test(command)) return 'faster';
}

export function glance(aim: Aim, direction: Glance) {
  aim.course ??= aim.yaw;
  aim.pan = undefined;
  const glint = direction === 'look-glint';
  const delta = (glint ? reflectionYaw : aim.course + bearings[direction]) - aim.yaw;
  // A deliberate pitch takes over from the automatic takeoff dip.
  if (glint && aim.cruise) aim.cruise.tilt = 1;
  aim.glance = {
    from: aim.yaw,
    fromPitch: glint ? aim.pitch : undefined,
    delta: Math.atan2(Math.sin(delta), Math.cos(delta)),
    elapsed: 0,
    forward: direction === 'look-ahead',
  };
}

// Interpolate only the eye. The course used by terrain following and the
// flight integrator stays fixed even through a second request mid-turn.
export function advanceGlance(aim: Aim, seconds: number) {
  const turn = aim.glance;
  if (!turn) return;
  turn.elapsed += seconds;
  const duration = 0.4 + 0.32 * Math.abs(turn.delta);
  const t = MathUtils.smootherstep(turn.elapsed, 0, duration);
  aim.yaw = turn.from + turn.delta * t;
  if (turn.fromPitch !== undefined)
    aim.pitch = MathUtils.lerp(turn.fromPitch, reflectionPitch - surfacePitch(true, 0, 'titan'), t);
  if (t === 1) {
    aim.glance = undefined;
    if (turn.forward && aim.course !== undefined) {
      aim.yaw = aim.course;
      aim.course = undefined;
    }
  }
}
