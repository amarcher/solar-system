import { useMemo, useReducer } from 'react';
import { Vector3 } from 'three';
import { getMoonsByPlanet } from '../../data/moons';
import { moonVisualRadius } from '../../utils/moonFraming';
import { getMoonPosition } from '../../utils/planetPositions';
import { galilean, skyNames, type Companion } from './galileanSky';

// JPL JUP365 mean semimajor axes in km, equatorial radius of Jupiter.
// https://ssd.jpl.nasa.gov/sats/elem/ and /planets/phys_par.html
const axes = { io:421800, europa:671100, ganymede:1070400, callisto:1882700 };
const lunarWidth = 2 * Math.asin(1737.4 / 384400);
export const diskLabel = 'Compare Jupiter’s apparent size';

export class JupiterDisk {
  private readonly moons = getMoonsByPlanet('jupiter').map(moon=>({
    id: moon.id, axis: galilean(moon.id) ? axes[moon.id] : moon.distanceFromPlanet,
    physical: moon.diameter / 2, enhanced: moonVisualRadius(moon.diameter),
    center: new Vector3(), factor: 1, radius: 0, present: false,
  }));
  private progress = 0;
  companion(id: string) {
    if (id !== this.site) return this.caster(id);
  }
  caster(id: string) {
    if (!this.progress) return;
    return this.moons.find(m=>m.id===id && m.present);
  }
  natural = false;
  radius?: number;
  readonly angle: number;
  readonly site: Companion;
  private refresh: () => void;
  constructor(site: Companion, refresh = () => {}, natural = false) {
    this.natural = natural;
    this.progress = natural ? 1 : 0;
    this.site = site;
    this.refresh = refresh;
    this.angle = 2 * Math.asin(71492 / axes[site]);
  }
  get explanation() {
    return 'At '+skyNames[this.site]+'’s mean orbital distance, Jupiter spans about '+
      (this.angle * 180 / Math.PI).toFixed(1)+'° across its equator. That’s roughly '+
      Math.round(this.angle / lunarWidth)+' full Moons side by side as seen from Earth. '+
      'The comparison uses mean orbit sizes. Directions, timing and terrain are illustrative.';
  }
  get brief() {
    return (this.natural ? 'Jupiter at its mean apparent size. Other moons are scaled down with it. Offer “enlarge Jupiter”. '
      : 'Jupiter is enlarged. The moons are enlarged too. Offer “show Jupiter at actual size”. ')+this.explanation;
  }
  toggle(enabled = !this.natural) {
    this.natural = enabled;
    this.refresh();
    return this.brief;
  }
  command(message: string) {
    const q = message.trim().toLowerCase().replace(/’/g,"'").replace(/[.!?]+$/,'')
      .replace(/^(?:hey )?stella,? /,'').replace(/^(?:(?:can|could|would) (?:you|we) )?(?:please )?/,'');
    if (/^(?:how (?:big|large|wide) (?:is|would) jupiter(?: really)?(?: be| look| appear)?(?: from here| in the sky)?|is jupiter really (?:that|this|so) big|what is jupiter's angular (?:size|diameter))$/.test(q))
      return this.brief;
    if (/^compare jupiter's (?:apparent )?size$/.test(q)) return this.toggle();
    if (/^(?:show|see|restore) (?:me )?(?:jupiter at (?:its )?|jupiter's |the )?(?:real|actual|natural|true) (?:angular |apparent )?size(?: of jupiter)?$/.test(q))
      return this.toggle(true);
    if (/^(?:enlarge jupiter|make jupiter (?:big|bigger|large) again|(?:show|restore) (?:the )?enlarged jupiter)$/.test(q))
      return this.toggle(false);
  }
  // Preserve pointing and the observer's lens. The model's compressed
  // orbits move the eye, so solve for the sphere radius on every frame.
  update(eye: Vector3, center: Vector3, enhanced: number, dt: number, reduced: boolean) {
    const step = reduced ? 1 : Math.min(.06, Math.max(0,dt)) / .95;
    const t = this.progress = Math.min(1,Math.max(0,this.progress+(this.natural ? step : -step)));
    const ease = t*t*(3-2*t);
    const scale = eye.distanceTo(center) / axes[this.site];
    const target = scale * 71492;
    // Work on display copies. The host moon, orbital phase, tracking
    // frame, camera and stored positions remain unchanged on reversal.
    if (t) for (const m of this.moons) {
      const point = getMoonPosition(m.id);
      m.present = !!point && point.distanceToSquared(center)>1e-10;
      if (!m.present || !point) continue;
      // Scale the host's shadow too, but keep its center coincident with
      // the terrain so the mutual-shadow shader still excludes itself.
      if (m.id === this.site) m.center.copy(point);
      else {
        m.factor = 1 + (scale*m.axis / point.distanceTo(center) - 1)*ease;
        m.center.lerpVectors(center,point,m.factor);
      }
      m.radius = m.enhanced + (scale*m.physical-m.enhanced)*ease;
    }
    return this.radius = enhanced + (target-enhanced)*ease;
  }
}

export function useJupiterDisk(site?: Companion, natural = false) {
  const [, refresh] = useReducer(n=>n+1,0);
  return useMemo(()=>site ? new JupiterDisk(site, refresh, natural) : undefined,[site,natural]);
}
