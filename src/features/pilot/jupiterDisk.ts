import { resonant, type ResonantMoon } from './resonance';
import { readSource, reciprocalTide, tideRange, tideStopRequest, type TideSource } from './tideSource';
import type { PullStop } from './pullGuide';
import { mapRequest } from './orbitInset';
import type { MoonDisplay } from './viewpoint';
import { localTideRequest, tideHint, tideKey, tideReading } from './localTide';
import { useMemo, useReducer } from 'react';
import { Vector3, type Vector4 } from 'three';
import { shadowCenter } from './ioTransit';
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
  private readonly eye = new Vector3();
  private readonly light = {
    ids: [] as readonly { id: string }[],
    casters: [] as readonly Vector4[],
    parent: undefined as Vector4 | undefined,
    sun: undefined as Vector3 | undefined,
  };
  // Borrow the actual shader inputs, including staged sunlight and filtered
  // slots. Only do the ray intersections when someone asks Stella.
  setLight(ids: readonly { id: string }[], casters: readonly Vector4[], parent: Vector4, sun: Vector3) {
    this.light.ids = ids;
    this.light.casters = casters;
    this.light.parent = parent;
    this.light.sun = sun;
  }
  tideVisible = false;
  orbitVisible = false;
  orbitField?: TideSource;
  selectDot(id?: ResonantMoon) {
    if (!id) return this.toggleMap(false);
    const field = readSource(this.site, id);
    this.orbitField = field?.source === this.orbitField?.source ? undefined : field;
    return this.toggleMap(true);
  }
  get orbitLabel() {
    return this.orbitVisible ? 'Hide the orbit map' : 'Show the orbit map';
  }
  get orbitHint() {
    const pair = this.orbitField;
    const compare = pair
      ? ' The mint arcs compare the direct tides between ' + skyNames[pair.target] + ' and ' + skyNames[pair.source] + '. The longer arc marks the stronger stretch per kilometer. Both arcs thicken as the moons approach. Thickness is compressed relative to this pair’s closest approach at mean orbital radii. Jupiter still dominates. Try “show the weakest tide”, then “show the strongest tide”. Select the same dot to clear.'
      : ' Select a neighboring dot or ask “compare tides with ' + (this.site === 'io' ? 'Europa' : 'Io') + '”.';
    return this.orbitVisible
      ? 'The spoke marks your moon, ' + skyNames[this.site] + '. Drag a dot to turn the sky forward or backward. Io is amber, Europa blue, Ganymede violet. Gold links show neighboring alignments from Jupiter. Spacing and sizes are illustrative. Your horizon can hide a moon. Select Jupiter in the map to close it.' + compare
      : 'Offer “show the orbit map” to turn the three moons through time from this spot.' + compare;
  }
  toggleMap(show = !this.orbitVisible) {
    if (show) this.tideVisible = false;
    if (!show) this.orbitField = undefined;
    this.orbitVisible = show;
    this.refresh();
    return show ? this.orbitHint : 'Orbit map hidden.';
  }
  mapCommand(
    question: string,
    { reveal, seek, hidden }: {
      reveal?: () => void;
      seek?: (field: TideSource, stop: PullStop) => string | undefined;
      hidden?: boolean;
    } = {},
  ) {
    const text = question.trim().toLowerCase().replace(/[.!?]+$/, '')
      .replace(/^(?:hey )?stella,? /, '').replace(/^(?:can|could|would) (?:we|you) /, '').replace(/^please /, '');
    const match = /^compare (?:the |our )?tides? with (io|europa|ganymede)$/.exec(text);
    if (match && resonant(this.site)) {
      const field = readSource(this.site, match[1]);
      if (!field) return 'You’re standing on ' + skyNames[this.site] + '. Choose one of the other two moons.';
      reveal?.();
      this.orbitField = field;
      return this.toggleMap(true);
    }
    if (this.orbitField && !hidden) {
      if (/^(?:hide|clear|stop) (?:the )?tide comparison$/.test(text)) return this.selectDot(this.orbitField.source);
      const answer = reciprocalTide(text, this.orbitField, true, false)?.answer;
      if (answer) return answer;
      const stop = tideStopRequest(text);
      if (stop === 'compare') return tideRange(this.orbitField);
      if (stop) return seek?.(this.orbitField, stop);
    }
    const action = mapRequest(question);
    if (!action) return;
    if (action === 'explain') return this.orbitHint;
    const show = action === 'show' || action === 'bring back';
    if (show) reveal?.();
    return this.toggleMap(show);
  }
  get display(): MoonDisplay {
    return { meanSky: this.natural, localTide: this.tideVisible };
  }
  get tideLabel() {
    return this.tideVisible ? 'Hide the local tide' : 'Show the local tide';
  }
  toggleTide(show = !this.tideVisible) {
    if (show) {
      this.orbitVisible = false;
      this.orbitField = undefined;
    }
    this.tideVisible = show;
    this.refresh();
    return show ? tideKey + ' ' + this.readTide() + ' Say “hide the local tide” to close it.' : 'Local tide hidden.';
  }
  // Use the true center line rather than the apparent sky direction.
  // The enlarged host introduces significant parallax at the horizon.
  private readonly radial = new Vector3();
  private readonly toward = new Vector3();
  get siteCosine() {
    const { ids, casters, parent } = this.light;
    const host = casters[ids.findIndex(m => m.id === this.site)];
    if (!parent || !host?.w || this.radius === undefined) return;
    const up = this.radial.set(host.x,host.y,host.z).negate().add(this.eye);
    const axis = this.toward.set(parent.x-host.x, parent.y-host.y, parent.z-host.z);
    if (!up.lengthSq() || !axis.lengthSq()) return;
    return up.normalize().dot(axis.normalize());
  }
  private readTide() {
    return tideReading(skyNames[this.site], this.siteCosine);
  }
  aboveHorizon() {
    const { ids, casters, parent } = this.light;
    const host = casters[ids.findIndex(m => m.id === this.site)];
    if (!parent || !host?.w) return false;
    const up = this.eye.clone().sub(new Vector3(host.x, host.y, host.z));
    return new Vector3(parent.x, parent.y, parent.z).sub(this.eye).dot(up) > 0;
  }
  private shadows() {
    const { ids, casters, parent, sun } = this.light;
    if (!parent || !sun?.lengthSq() || !parent.w) return 'The view of Jupiter is still loading.';
    const center = new Vector3(parent.x, parent.y, parent.z);
    const sight = center.clone().sub(this.eye);
    if (sight.length() <= parent.w) return 'The view of Jupiter is still loading.';
    const limb = Math.asin(parent.w / sight.length());
    // A clock face upright relative to the local horizon, independent of
    // head roll and lens. The direction is undefined at the zenith.
    const host = casters[ids.findIndex(m => m.id === this.site)];
    const right = new Vector3();
    if (host?.w) {
      const vertical = this.eye.clone().sub(new Vector3(host.x, host.y, host.z)).normalize();
      right.crossVectors(sight.clone().normalize(), vertical);
    }
    const upright = right.clone().cross(sight).normalize();
    const oriented = right.lengthSq() > .01;
    right.normalize();
    const near: string[] = [], far: string[] = [];
    const hit = new Vector3();
    for (const [i, caster] of casters.entries()) {
      const id = ids[i]?.id;
      if (!galilean(id) || caster.w <= 0) continue;
      const moon = new Vector3(caster.x, caster.y, caster.z);
      if (!shadowCenter(moon, center, sun, parent.w, hit)) continue;
      const name = skyNames[id];
      const ray = hit.clone().sub(this.eye);
      if (hit.sub(center).dot(ray) >= 0) {
        far.push(name);
        continue;
      }
      const offset = ray.angleTo(sight) / limb;
      const hour = Math.round(6 * Math.atan2(ray.dot(right), ray.dot(upright)) / Math.PI);
      const bearing = oriented && offset >= .15 ? ' at ' + ((hour + 12) % 12 || 12) + ' o’clock' : '';
      const where = offset < .15 ? 'near the center' : offset > .9 ? 'near the edge'
        : 'about ' + Math.round(offset * 10) * 10 + '% of the way from the center to the edge';
      near.push(name + ' was casting a shadow' + bearing + ' ' + where + '.' +
        (id === this.site ? ' That’s the moon beneath your feet!' : ''));
    }
    const result = near.length ? near.join(' ') :
      'no Galilean moon’s shadow was centered on the side facing us. A shadow can still graze the edge.';
    const hidden = far.map(name => ' The center of ' + name + '’s shadow fell on the far side.').join('');
    return 'When you asked, ' + result + hidden;
  }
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
      : 'Jupiter is enlarged. The moons are enlarged too. Offer “show Jupiter at actual size”. ')+this.explanation + ' ' + (this.tideVisible ? tideKey + ' Ask “which way is Jupiter pulling here?” for a fresh reading.' : tideHint);
  }
  toggle(enabled = !this.natural) {
    this.natural = enabled;
    this.refresh();
    return this.brief;
  }
  command(message: string, showTide?: () => void) {
    const q = message.trim().toLowerCase().replace(/’/g,"'").replace(/[.!?]+$/,'')
      .replace(/^(?:hey )?stella,? /,'').replace(/^(?:(?:can|could|would) (?:you|we) )?(?:please )?/,'');
    if (/^where (?:does (?:the tide|jupiter's tide) (?:pull|act)|is (?:the tide|jupiter's tide)) (?:entirely |only )?sideways$/.test(q))
      return 'In this model the tide acts sideways about 55 degrees from the point facing Jupiter, and the same distance from the opposite point. The two diamonds mark examples. Offer “take me where the tide pulls sideways”.';
    const action = localTideRequest(q);
    if (action === 'read') return this.readTide();
    if (action === 'show') showTide?.();
    if (action) return this.toggleTide(action === 'show');
    if (/^(?:(?:which moon's|whose) shadow is (?:this|that)|is (?:this|that) (?:io|europa|ganymede|callisto)'s shadow) on jupiter$/.test(q))
      return this.shadows();
    const spot = q.match(/^(.+?) (?:(?:that|this|a|the|those|any) )?(?:shadows?|(?:dark|black) (?:spots?|dots?)) on jupiter(?:'s (?:clouds|face|disk))?(?: (?:right )?now)?$/);
    if (spot && (
      /^(?:which|what) moons? (?:is casting|are casting|casts?|is making)$/.test(spot[1]) ||
      /^(?:what(?: is|'s)(?: (?:casting|making|causing))?|what casts|whose|can (?:i|we) see|is there|are there)$/.test(spot[1])
    )) return this.shadows();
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
    this.eye.copy(eye);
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

export function useJupiterDisk(site?: Companion, initial?: MoonDisplay) {
  const [, refresh] = useReducer(n=>n+1,0);
  // Initialize once per incoming snapshot. Later toggles belong to the
  // visitor, including when they move between points on the same moon.
  return useMemo(() => {
    if (!site) return;
    const disk = new JupiterDisk(site, refresh, initial?.meanSky);
    disk.tideVisible = !!initial?.localTide;
    return disk;
  }, [site, initial]);
}
