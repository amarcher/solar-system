import { MathUtils } from 'three';

// Head direction is in room coordinates. Separate thresholds prevent
// small variations in the tracked pose from flashing the row on and off.
export function headsetControls() {
  let remaining = 0;
  let lowered = false;
  let expanded = false;
  let previousThreshold = -0.4;
  let dismissed = false;
  let opacity = 1;
  return {
    get expanded() { return expanded; },
    expand(seconds = 6) {
      remaining = seconds;
      dismissed = false;
      expanded = true;
    },
    collapse() { expanded = false; },
    get opacity() {
      return opacity;
    },
    show(seconds = 3.5) {
      remaining = seconds;
      dismissed = false;
    },
    hide() {
      remaining = 0;
      dismissed = true;
    },
    update(y: number, dt: number, reduced: boolean, inSession: boolean, surface: boolean, byVehicle = false, aimingMic = false) {
      remaining = Math.max(0, remaining - dt);
      // The model is initially 45 cm below eye level at 1.4 m.
      // Looking at its center should not count as looking for controls.
      // The parked vehicle fills the lower half of the view. Looking
      // at its skids should not summon controls over the model.
      // A surface glance can become a normal gaze at the floating model.
      // Re-evaluate it in the new frame instead of retaining the old latch.
      const threshold = byVehicle ? -0.56 : surface ? -0.2 : -0.4;
      if (threshold !== previousThreshold) lowered = false;
      previousThreshold = threshold;
      if (y > (byVehicle ? -0.46 : surface ? -0.14 : -0.32)) {
        if (lowered && !dismissed) remaining = Math.max(remaining, 1.6);
        lowered = false;
        if (!aimingMic) dismissed = false;
      } else if (y < threshold && !lowered) {
        lowered = true;
        if (!dismissed) expanded = true;
      }

      if (aimingMic && !dismissed) remaining = Math.max(remaining, .5);
      const visible = !inSession || remaining > 0 || (lowered && !dismissed);
      opacity =
        reduced || !inSession
          ? Number(visible)
          : MathUtils.damp(opacity, Number(visible), visible ? 16 : 9, dt);
      if (opacity < .03 || !inSession) expanded = false;
    },
  };
}

export function controlRequest(message: string) {
  const command = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '');
  const match =
    /^(?:stella,? )?(?:(?:can|could) you )?(?:please )?(show|hide|bring back|dismiss) (?:me )?(?:the )?(?:controls|toolbar|buttons)(?: please)?$/.exec(
      command,
    );
  if (match) return match[1] === 'hide' || match[1] === 'dismiss' ? 'hide' : 'show';
}

// Keep the most useful gestures and a way out on the first row. Stable
// source order within each row keeps playback toggles in the same slot.
export function headsetRows<T extends {icon:string; fixed?:boolean}>(buttons:T[], walkaround = false, overview = false) {
  if (buttons.length <= 6) return { primary:buttons, secondary:[] as T[] };
  const journey = buttons.some(b=>b.icon==='journey') && buttons.some(b=>b.icon==='nextPhoto');
  const hasBack = buttons.some(b=>b.icon === 'up' || b.icon === 'back');
  const rank = (b:T) => {
    if (b.fixed || b.icon === 'voice' || b.icon === 'muted') return 0;
    if (overview && b.icon==='passages') return .5;
    if (journey && (b.icon==='journey' || b.icon==='nextPhoto')) return .5;
    if (walkaround && ['previousPhoto', 'nextPhoto'].includes(b.icon)) return 1;
    if (b.icon==='journey'||['up','back'].includes(b.icon) || (!hasBack && b.icon==='home')) return 1;
    if (['fly','hover','land','alignment','play'].includes(b.icon)) return 2;
    if (b.icon === 'passages') return 3;
    if (['resonance','waves','lens','home','core','mantle','surface'].includes(b.icon)) return 4;
    return 5;
  };
  // In passthrough the additional room shortcut can split the left/right pair.
  const slots = (walkaround || journey) && buttons.some(b => b.icon === 'room') ? 6 : 5;
  const first = new Set([...buttons].sort((a,b)=>rank(a)-rank(b)).slice(0,slots));
  return {primary:buttons.filter(b=>first.has(b)), secondary:buttons.filter(b=>!first.has(b))};
}
