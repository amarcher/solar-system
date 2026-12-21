import { Vector3 } from 'three';
import { moonOrbitShape } from '../../astronomy/moonOrbitShape';
import { getMoonById } from '../../data/moons';
import { galileans, skyNames, type Companion } from './galileanSky';
import type { Aim } from './model';
import { SkyFrame } from './skyFrame';

export const shadowLabel = 'Show our shadow on Jupiter';
export const shadowHint = 'Offer “Show our shadow on Jupiter” to pause at a staged alignment from this moon.';
export const stagedHint = 'This sky uses an illustrated shadow alignment. Offer “restore the previous sky”.';
export const restoreLabel = 'Restore the previous sky';

export function moonShadowRequest(question: string, site: Companion) {
  const q = question.trim().toLowerCase().replace(/’/g, "'").replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /,'').replace(/^(?:(?:can|could|would) (?:you|we) )?(?:please )?/,'');
  if (/^(?:restore|bring back|return to|go back to) (?:the |my )?(?:previous|original|old) sky$/.test(q)) return 'restore';
  const match = /^(?:show(?: me| us)?|see|watch|replay) (our|this moon's|io's|europa's|ganymede's|callisto's) (?:own )?shadow (?:on|cross|crossing) jupiter$/.exec(q);
  if (match && (match[1] === 'our' || match[1] === "this moon's" || match[1] === site + "'s")) return 'stage';
}

// Choose a node where the observer moon crosses the Sun's plane. Aim the
// other three away from the beam so only this moon casts a central shadow.
// This is a teaching arrangement, never a prediction or a resonance state.
function alignment(site: Companion) {
  const y = new Vector3(0, 1, 0);
  const pole = y.clone().applyQuaternion(moonOrbitShape(getMoonById(site)!).frame);
  const node = pole.cross(y).normalize();
  if (!node.lengthSq()) node.set(0, 0, 1);
  if (node.z < 0) node.negate();
  const phases = new Map([['jupiter', Math.atan2(-node.z, -node.x)]]);
  const offsets = [1.1, -1.4, 2.4];
  for (const id of galileans) {
    const orbit = moonOrbitShape(getMoonById(id)!);
    const local = node.clone().applyAxisAngle(y, id === site ? 0 : offsets.shift()!)
      .applyQuaternion(orbit.frame.clone().invert());
    const trueAngle = Math.atan2(-local.z, local.x) - orbit.periapsis;
    const e = orbit.eccentricity;
    const eccentric = Math.atan2(Math.sqrt(1 - e * e) * Math.sin(trueAngle), e + Math.cos(trueAngle));
    phases.set(id, eccentric - e * Math.sin(eccentric));
  }
  return phases;
}

export class MoonShadow extends SkyFrame {
  readonly before: { frame: SkyFrame; paused: boolean; natural: boolean; lens?: Pick<Aim, 'yaw' | 'pitch' | 'manual' | 'zoom'> };
  readonly site: Companion;
  constructor(site: Companion, frame: SkyFrame, paused: boolean, natural: boolean, aim?: Aim) {
    super(alignment(site));
    this.site = site;
    const lens = aim && { yaw: aim.yaw, pitch: aim.pitch, manual: aim.manual, zoom: aim.zoom };
    this.before = frame instanceof MoonShadow && frame.site === site
      ? frame.before : { frame: frame.snapshot(), paused, natural, lens };
  }
  get brief() {
    return 'Paused at an illustrated alignment. ' + skyNames[this.site] +
      ' blocks sunlight over Jupiter’s clouds. Resume to watch the shadow move, or say “restore the previous sky”.';
  }
}
