// Allow a tracked position to settle before anchoring the room. With a
// usable orientation alone the model can already appear in front of us.
// ArScene corrects that provisional origin once real tracking arrives.
export const SETTLE_FRAMES = 20;
const MISSING_POSE_LIMIT = 379;

export function initialPose() {
  let tracked = 0;
  let oriented = 0;
  let waiting = 0;
  return function ready(
    pose: Pick<XRViewerPose, 'emulatedPosition'> | null | undefined,
    visible: boolean,
    delta: number,
    canRealign = true,
  ) {
    if (!visible) {
      tracked = oriented = waiting = 0;
      return false;
    }
    if (pose && !pose.emulatedPosition) {
      oriented = 0;
      return ++tracked >= SETTLE_FRAMES;
    }
    tracked = 0;
    // A cold shader, background tab or sleeping headset can span a large
    // delta. Require at least 20 actual samples before accepting orientation.
    oriented = pose && canRealign ? oriented + Math.min(.05, delta) : 0;
    // Preserve the previous fallback for runtimes that never supply a pose.
    return ++waiting >= MISSING_POSE_LIMIT || oriented >= 1;
  };
}
