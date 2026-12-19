import { noise } from '../pilot/environmentSound';
import { shafts, type RotorMotion } from './rotors';

// Air passing the three blades and a softer mechanical rumble. Four
// independent sources move with the hubs in listener-relative metres.
export function rotorMix(ctx: AudioContext, bus: GainNode) {
  const hubs = shafts.map((_, i) => {
    const jet = noise(ctx, 470, 3.29 + i * 0.33);
    const motor = noise(ctx, 140, 3.12 + i * 0.24);
    const pan = ctx.createPanner();
    pan.panningModel = 'HRTF';
    pan.refDistance = 1.25;
    pan.rolloffFactor = 0.72;
    jet.gain.connect(pan);
    motor.gain.connect(pan);
    pan.connect(bus);
    return { jet, motor, pan };
  });
  let quiet = true;
  return (motion?: RotorMotion) => {
    if (!motion?.speed && quiet) return;
    quiet = !motion?.speed;
    const t = ctx.currentTime,
      speed = motion?.speed ?? 0;
    hubs.forEach(({ jet, motor, pan }, i) => {
      const offset = motion?.sources[i];
      if (offset) {
        pan.positionX.setTargetAtTime(offset.x, t, 0.035);
        pan.positionY.setTargetAtTime(offset.y, t, 0.035);
        pan.positionZ.setTargetAtTime(offset.z, t, 0.035);
      }
      const thrust = motion?.thrust ?? 0;
      const sweep = 0.5 + 0.5 * Math.cos(3 * (motion?.angle ?? 0)) * (1 - thrust);
      jet.filter.frequency.setTargetAtTime(240 + speed * (410 + 120 * sweep + 270 * thrust), t, 0.05);
      jet.gain.gain.setTargetAtTime(speed * (0.058 + 0.087 * sweep + 0.07 * thrust), t, 0.032);
      motor.filter.frequency.setTargetAtTime(85 + speed * (140 + 130 * thrust), t, 0.06);
      motor.gain.gain.setTargetAtTime(0.18 * speed, t, 0.06);
    });
  };
}
