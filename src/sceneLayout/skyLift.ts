import { Euler, Quaternion, MathUtils } from 'three';
import type { SkyFrame } from '../hooks/useSkyMoments';
import { skyCameraAngles, type SkyLook } from '../astronomy/skyFinder';

export const liftCredit =
  'Illustrated ascent above the observing site. Sunlight follows the sky clock. Enhanced city lights use NASA’s 2016 Black Marble map when available. Clouds and reflections are illustrated.';

export type LiftAction = 'up' | 'down' | 'continue' | 'mark' | 'hide' | 'info' | 'center';
export function liftRequest(message: string): LiftAction | undefined {
  const text = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:could|would|can) (?:we|you) )?(?:please )?/, '');
  if (
    /^(?:(?:rise|fly|take me|lift me) (?:up )?above (?:the )?earth|show me earth from (?:above|space))$/.test(
      text,
    )
  )
    return 'up';
  if (
    /^(?:descend|land|(?:go |take me )?back to (?:the |my )?(?:sky|surface|ground)|return to (?:the |my )?sky)$/.test(
      text,
    )
  )
    return 'down';
  if (/^(?:continue|resume|keep going|fly there|continue (?:the )?flight)$/.test(text)) return 'continue';
  if (
    /^(?:where did (?:i|we) (?:launch|start)|(?:mark|show) (?:the |my )?(?:launch (?:site|point)|starting point))$/.test(
      text,
    )
  )
    return 'mark';
  if (/^(?:hide|remove) (?:the |my )?(?:marker|launch site)$/.test(text)) return 'hide';
  if (/^(?:look down|recenter|center earth)$/.test(text)) return 'center';
  if (/^(?:where am i|what are (?:those|the) lights|is this (?:real|live)|what am i looking at)$/.test(text))
    return 'info';
}

export type LiftPose = Pick<SkyFrame, 'azimuth' | 'polar' | 'zoom'>;
export class SkyLift {
  origin: SkyFrame;
  marker = false;
  destination: string | null;
  height = 0;
  private tilt = 0;
  private initialTilt = 0;
  private readonly axis = new Euler(0, 0, 0, 'YXZ');
  private readonly base = new Quaternion();
  // Rotate the camera-controls frame so the launch site is on its equator.
  // At the ordinary sky's nadir, one drag direction is clamped and the other spins.
  orient(rotation: Quaternion, azimuth: number, polar: number) {
    const yaw = this.origin.azimuth;
    rotation.setFromEuler(this.axis.set(polar - Math.PI / 2, azimuth - yaw, 0));
    this.base.setFromEuler(this.axis.set((-this.tilt * Math.PI) / 2, yaw, 0));
    rotation.premultiply(this.base);
  }
  phase: 'rising' | 'above' | 'descending' | 'departing' | 'centering' | 'done' = 'rising';
  private elapsed = 0;
  private start?: LiftPose;
  private initial = 0;
  private target?: SkyLook;
  finish: (depart: string | null) => void;
  change: () => void;

  constructor(frame: SkyFrame, finish: (depart: string | null) => void, change: () => void) {
    this.origin = frame;
    this.destination = frame.selected;
    this.finish = finish;
    this.change = change;
  }
  // Start on the same overhead view as a completed climb. The observer
  // frame remains the destination throughout the descent.
  arrive() {
    this.height = 1;
    this.tilt = 1;
    this.marker = true;
    this.move('down');
    this.start = { azimuth: this.origin.azimuth, polar: Math.PI / 2, zoom: 1 };
  }
  get brief() {
    return (
      '[Above Earth] ' +
      this.phase +
      '. ' +
      liftCredit +
      (this.marker
        ? ' The gold circle marks the observing site.'
        : ' Say “mark my launch site” to locate the observer.') +
      (this.destination
        ? ' Continue to ' + this.destination + ' or descend to the sky.'
        : ' Descend to the sky to choose a destination.')
    );
  }
  move(action: 'down' | 'continue' | 'center', target?: SkyLook) {
    if (this.phase === 'done') return;
    this.phase = action === 'down' ? 'descending' : action === 'center' ? 'centering' : 'departing';
    this.start = undefined;
    this.initial = this.height;
    this.initialTilt = this.tilt;
    this.elapsed = 0;
    this.target = target;
    this.change();
  }
  advance(current: LiftPose, delta: number, reduced: boolean) {
    if (this.phase === 'above' || this.phase === 'done') return;
    this.start ??= current;
    const begin = this.start;
    const down = this.phase === 'descending',
      fly = this.phase === 'departing';
    const duration = this.phase === 'rising' ? 2.75 : down ? 2.1 : 1.2;
    this.elapsed += MathUtils.clamp(delta, 0, 0.06);
    const t = reduced ? 1 : Math.min(1, this.elapsed / duration);
    const pan = MathUtils.smootherstep(t, 0, 1);
    const aim = fly && this.target ? skyCameraAngles(this.target, begin.azimuth) : null;
    const a =
      aim?.[0] ??
      begin.azimuth +
        MathUtils.euclideanModulo(this.origin.azimuth - begin.azimuth + Math.PI, 2 * Math.PI) -
        Math.PI;
    const b = aim?.[1] ?? (down ? this.origin.polar : Math.PI / 2);
    const zoom = down ? this.origin.zoom : 1;
    const heightT =
      this.phase === 'rising'
        ? MathUtils.smootherstep(t, 0.24, 1)
        : down
          ? MathUtils.smootherstep(t, 0, 0.76)
          : pan;
    this.height = MathUtils.lerp(this.initial, down ? 0 : 1, heightT);
    this.tilt = MathUtils.lerp(this.initialTilt, down || fly ? 0 : 1, pan);
    if (t === 1) {
      this.phase = down || fly ? 'done' : 'above';
      if (down || fly) queueMicrotask(() => this.finish(fly ? this.destination : null));
      else queueMicrotask(this.change);
    }
    return {
      azimuth: MathUtils.lerp(begin.azimuth, a, pan),
      polar: MathUtils.lerp(begin.polar, b, pan),
      zoom:
        begin.zoom *
        Math.pow(
          zoom / begin.zoom,
          down ? MathUtils.smoothstep(t, 0.65, 1) : MathUtils.smoothstep(t, 0, 0.33),
        ),
    };
  }
}

export function liftRadius(height: number, aspect: number, fov: number) {
  const half = Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(1, aspect));
  const dip = Math.acos(Math.sin(half * 0.78));
  return 1 / Math.cos(MathUtils.lerp(0.009, dip, height));
}
