import { MathUtils, Quaternion, Vector3 } from 'three';

export type OrbitAngle = 'above' | 'edge' | 'tilt';
export const angleHint = 'Offer “show the orbits from above”, “show the orbits edge on” or “tilt the orbits”. These turn the model and leave the clock alone.';

export function orbitAngleRequest(message: string): OrbitAngle | undefined {
  const text = message.toLowerCase().replace(/[.,!?-]/g,' ').replace(/\s+/g,' ').trim()
    .replace(/^(?:hey )?stella /,'').replace(/^(?:can|could|would) (?:you|we) /,'')
    .replace(/^please /,'').replace(/ please$/,'');
  if (/^tilt (?:the |these )?(?:orbits|model|tracks)$/.test(text)) return 'tilt';
  const match = /^(?:show(?: me| us)?|see|view|look at) (?:the |these )?(?:orbits|model|tracks|moons|this|them) (from above|face on|edge on|from the side|at an angle)$/.exec(text);
  if (match) return match[1] === 'at an angle' ? 'tilt' :
    match[1] === 'edge on' || match[1] === 'from the side' ? 'edge' : 'above';
}

// Rotate the whole display about its anchor in tracking space, retaining
// the existing line of nodes. Sample once so walking around still works.
export function orbitTurn(turn: Quaternion, head: Vector3, anchor: Vector3, tilt: number, angle: OrbitAngle | 'transit') {
  const eye = head.clone().sub(anchor);
  if (eye.lengthSq() < 1e-8) return turn.clone();
  eye.normalize();
  // Same local normal as teachingOrbit. Use the nearer face to avoid a flip.
  const pole = new Vector3(0,1,0).applyAxisAngle(new Vector3(0,0,1), MathUtils.degToRad(tilt)).applyQuaternion(turn);
  if (pole.dot(eye) < -1e-7) pole.negate();
  const axis = new Vector3().crossVectors(pole, eye);
  const opening = Math.atan2(pole.dot(eye), axis.length());
  if (axis.lengthSq() < 1e-8) {
    // Face-on has no unique line of nodes. Prefer a horizontal hinge.
    axis.crossVectors(new Vector3(0,1,0), eye);
    if (axis.lengthSq() < 1e-8) axis.set(1,0,0);
  }
  // The transit needs both shadow footprints visible above the dock.
  const goal = MathUtils.degToRad({ above: 90, edge: 0, transit: 38, tilt: 58 }[angle]);
  return new Quaternion().setFromAxisAngle(axis.normalize(), goal - opening).multiply(turn).normalize();
}

// Allow room for the near side of Ganymede's track. Keep scale and IPD
// untouched. A visitor-requested turn always uses their existing anchor.
export function frameOrbits(view: {turn: Quaternion; anchor: Vector3}, head: Vector3, tilt: number, angle?: OrbitAngle | 'transit') {
  const anchor = view.anchor.clone();
  const offset = anchor.clone().sub(head);
  if (!angle && offset.lengthSq() > 1e-8 && offset.length() < 1.96) {
    // At normal focus height, clear the microphone below the model.
    if (Math.abs(offset.y + .15) < .05 && offset.length() > 1) offset.y = -.025;
    anchor.copy(head).add(offset.setLength(1.96));
  }
  const turn = orbitTurn(view.turn, head, anchor, tilt, angle ?? 'tilt');
  const from = view.turn.clone(), start = view.anchor.clone();
  const duration = Math.max(.6, from.angleTo(turn) / 1.05);
  let elapsed = 0;
  return (delta: number, instant: boolean) => {
    elapsed += MathUtils.clamp(delta, 0, .05);
    const t = instant ? 1 : MathUtils.smoothstep(elapsed, 0, duration);
    view.turn.slerpQuaternions(from, turn, t);
    view.anchor.lerpVectors(start, anchor, t);
    return t === 1;
  };
}
