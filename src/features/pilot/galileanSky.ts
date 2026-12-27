import type { Sightline } from '../../voice/sightline';
import { MathUtils, Quaternion, Raycaster, type Scene, Vector3 } from 'three';

export const galileans = ['io', 'europa', 'ganymede', 'callisto'] as const;
export type Companion = (typeof galileans)[number];
export function galilean(id?: string): id is Companion {
  return galileans.some((moon) => moon === id);
}
export type SkyTurn = `look-${Companion}`;
export const skyNames = {
  jupiter: 'Jupiter',
  io: 'Io',
  europa: 'Europa',
  ganymede: 'Ganymede',
  callisto: 'Callisto',
};
type Body = keyof typeof skyNames;
export const skyTargets: Record<SkyTurn, Companion> = {
  'look-europa': 'europa',
  'look-io': 'io',
  'look-ganymede': 'ganymede',
  'look-callisto': 'callisto',
};
export function isSkyTurn(action: unknown): action is SkyTurn {
  return typeof action === 'string' && Object.hasOwn(skyTargets, action);
}

function disk() {
  return { ray: new Vector3(), radius: 0 };
}

// Cache one frame in place. Compute angles only on a question, without
// tying React updates or Stella's context stream to the render rate.
export class GalileanSky {
  readonly companions: Companion[];
  readonly site: Companion;
  constructor(site: Companion) {
    this.site = site;
    this.companions = galileans.filter((id) => id !== site);
  }
  private disks = { jupiter: disk(), io: disk(), europa: disk(), ganymede: disk(), callisto: disk() };
  private up = new Vector3();
  private eye = new Vector3();
  private right = new Vector3();
  private forward = new Vector3();
  private sight = new Vector3();
  private scene?: Scene;
  private sun = new Vector3();

  frame(eye: Vector3, up: Vector3, view: Quaternion, center: Vector3, radius: number, scene?: Scene, sun?: Vector3) {
    this.scene = scene;
    if (sun) this.sun.copy(sun).normalize();
    else this.sun.setScalar(0);
    this.eye.copy(eye);
    this.up.copy(up);
    this.sight.set(0, 0, -1).applyQuaternion(view);
    this.right.set(1, 0, 0).applyQuaternion(view);
    this.forward.crossVectors(up, this.right).normalize();
    this.record('jupiter', center, radius);
    for (const id of this.companions) this.disks[id].radius = 0;
  }
  record(id: Body, center: Vector3, radius: number) {
    this.disks[id].ray.subVectors(center, this.eye);
    this.disks[id].radius = radius;
  }
  // Rebase the current illustrated disks without touching the live observer.
  // This also keeps the special Io transit scale and any staged orbit phases.
  atWaypoint(eye: Vector3, up: Vector3, view: Quaternion, question: string) {
    const preview = new GalileanSky(this.site);
    const center = (id: Body) => this.disks[id].ray.clone().add(this.eye);
    preview.frame(eye, up, view, center('jupiter'), this.disks.jupiter.radius, this.scene);
    for (const id of this.companions) preview.record(id, center(id), this.disks[id].radius);
    return preview.answer(question, 'waypoint');
  }
  private read(id: Body) {
    const { ray, radius } = this.disks[id];
    if (!radius) return;
    const distance = ray.length();
    const height = ray.dot(this.up);
    const elevation = MathUtils.radToDeg(Math.asin(MathUtils.clamp(height / distance, -1, 1)));
    const bearing = MathUtils.radToDeg(Math.atan2(ray.dot(this.right), ray.dot(this.forward)));
    const planet = this.disks.jupiter;
    const behind = id !== 'jupiter' && distance > planet.ray.length();
    const separation = ray.angleTo(planet.ray);
    const limb = Math.asin(planet.radius / planet.ray.length());
    const size = Math.asin(radius / distance);
    // Evaluate the illustrated disks, including one large moon passing
    // across a smaller, more distant one. Check the closest blocker first.
    const hiddenBy = (['jupiter', ...this.companions] as Body[])
      .filter((other) => other !== id && this.disks[other].radius > 0)
      .sort((a, b) => this.disks[a].ray.lengthSq() - this.disks[b].ray.lengthSq())
      .find((other) => {
        const disk = this.disks[other];
        const range = disk.ray.length();
        return range < distance && ray.angleTo(disk.ray) + size <= Math.asin(disk.radius / range);
      });
    const below = height < -radius;
    const crossing = Math.abs(height) <= radius;
    const overlap = id !== 'jupiter' && separation < limb + size;
    const direction =
      Math.abs(elevation) > 89
        ? ''
        : Math.abs(bearing) < 4
          ? ', straight ahead'
          : Math.abs(bearing) > 176
            ? ', behind you'
            : ', ' + Math.round(Math.abs(bearing)) + '° to your ' + (bearing > 0 ? 'right' : 'left');
    const sky = crossing
      ? 'crossing the horizon'
      : Math.round(Math.abs(elevation)) + '° ' + (below ? 'below' : 'above') + ' the horizon';
    const cover = hiddenBy
      ? ', hidden behind ' + skyNames[hiddenBy]
      : overlap
        ? behind
          ? ', partly behind Jupiter'
          : ', in front of Jupiter'
        : '';
    return { blocked: below || !!hiddenBy, text: skyNames[id] + ' was ' + sky + direction + cover + '.' };
  }
  // A stationary site keeps Jupiter at the same local bearing throughout
  // the turn. Probe the streamed mesh once on request, never on each frame.
  jupiterWindow() {
    const opening = this.jupiterSightline();
    return opening === 'center' ? undefined : opening;
  }
  private jupiterSightline() {
    const terrain = this.scene?.getObjectByName('surface-tiles-' + this.site);
    const { ray, radius } = this.disks.jupiter;
    if (!terrain?.visible || !terrain.children.length || !radius) return;
    const distance = ray.length();
    const center = ray.clone().normalize();
    const elevation = Math.asin(MathUtils.clamp(center.dot(this.up), -1, 1));
    const size = Math.asin(radius / distance);
    if (elevation + size <= 0) return;
    const flat = center.clone().projectOnPlane(this.up).normalize();
    const cast = new Raycaster(this.eye, new Vector3(), 0, distance);
    const clear = (bearing: number, altitude: number) => {
      cast.ray.direction.copy(flat).applyAxisAngle(this.up, bearing)
        .multiplyScalar(Math.cos(altitude)).addScaledVector(this.up, Math.sin(altitude));
      return !terrain.children.some(tile => tile.visible && cast.intersectObject(tile, false).length);
    };
    if (elevation >= 0 && clear(0, elevation)) return 'center' as const;
    if (elevation + size >= Math.PI / 2) return;

    // Intersect vertical slices with the angular disk. A notch to one
    // side can reveal the planet even when its upper pole is hidden.
    for (const offset of [0, 0.55, -0.55, 0.85, -0.85]) {
      const bearing = size * offset;
      const x = Math.cos(elevation) * Math.cos(bearing);
      const y = Math.sin(elevation);
      const mid = Math.atan2(y, x);
      const half = Math.acos(MathUtils.clamp(Math.cos(size) / Math.hypot(x, y), -1, 1));
      const low = Math.max(0, mid - half);
      const high = mid + half;
      if (high <= low) continue;
      // Prefer the middle of the exposed cap over a grazing ray.
      for (const fraction of [0.5, 0.75, 0.9, 0.98]) {
        const altitude = MathUtils.lerp(low, high, fraction);
        if (clear(bearing, altitude)) return { bearing, altitude };
      }
    }
    return null;
  }

  // The center ray includes pitch, unlike our horizontal bearing. Resolve
  // overlapping silhouettes by the first sphere hit, including during transit.
  private identify(hit?: (id: Body) => void) {
    const site = skyNames[this.site];
    if (!this.disks.jupiter.radius) return 'Wait for the descent to finish.';
    if (this.sight.dot(this.up) < 0)
      return 'You were looking below the local horizon on ' + site + '. Look up to identify a disk.';
    let target: Body | undefined;
    let depth = Infinity;
    let nearby: Body | undefined;
    let gap = MathUtils.degToRad(3);
    const bodies: Body[] = ['jupiter', ...this.companions];
    for (const id of bodies) {
      const { ray, radius } = this.disks[id];
      if (!radius) continue;
      const along = ray.dot(this.sight);
      if (along <= 0) continue;
      const chordSquared = radius * radius - (ray.lengthSq() - along * along);
      if (chordSquared >= 0) {
        const hit = along - Math.sqrt(chordSquared);
        if (hit < depth) {
          target = id;
          depth = hit;
        }
      } else {
        const edge = ray.angleTo(this.sight) - Math.asin(radius / ray.length());
        if (edge < gap && !this.read(id)?.blocked) {
          nearby = id;
          gap = edge;
        }
      }
    }
    const prefix = 'From ' + site + ' when you asked, ';
    // The split lens and sky share their center ray. Query only the active
    // streamed tiles on demand, after their world matrices have been drawn.
    const terrain = this.scene?.getObjectByName('surface-tiles-' + this.site);
    if (terrain?.visible) {
      const ray = new Raycaster(this.eye, this.sight, 0, depth);
      if (terrain.children.some(tile => tile.visible && ray.intersectObject(tile, false).length)) {
        const ground = this.site === 'europa' ? 'ice' : 'terrain';
        return prefix + ground + ' filled the center of your view.' +
          (target ? ' The ridge blocked the part of ' + skyNames[target] + ' directly ahead.' : '');
      }
    }
    if (target) {
      const reading = this.read(target)!;
      hit?.(target);
      return prefix + skyNames[target] + ' was in your line of sight. ' + reading.text +
        (terrain?.visible ? '' : ' This uses the illustrated disks. Terrain can obscure them.');
    }
    if (nearby) return prefix + 'the center missed the disks. The nearest edge was ' +
      skyNames[nearby] + '’s, within 3°. ' + this.read(nearby)!.text;
    return prefix + 'your view pointed between the disks. Aim at a disk and ask again.';
  }
  blocked(id: Companion) {
    if (id === this.site) return 'You are on ' + skyNames[id] + '.';
    const reading = this.read(id);
    if (!reading) return 'Wait for the moons to appear.';
    if (reading.blocked) return reading.text + ' Staying here.';
  }
  // Test the same parallel ray and soft limb as the terrain shader.
  // Use the observer position, not the center of the moon. In this
  // compressed illustration a nearby moon can shade just part of the ice.
  private sunlight() {
    if (!this.sun.lengthSq()) return 'Wait for the surface lighting to appear.';
    const site = 'At your spot on ' + skyNames[this.site] + ' when you asked, ';
    if (this.sun.dot(this.up) <= 0) return site + 'the Sun was below the local horizon.';
    const bodies: Body[] = ['jupiter', ...this.companions];
    let strongest = 1;
    let blocker: Body | undefined;
    for (const id of bodies) {
      const { ray, radius } = this.disks[id];
      const depth = ray.dot(this.sun);
      if (depth <= 0 || radius <= 0) continue;
      const offset = ray.clone().cross(this.sun).length();
      const edge = Math.min(radius * .55, depth * .009 + radius * .035);
      const fraction = MathUtils.smoothstep(offset, radius - edge, radius + edge);
      if (fraction < strongest) {
        strongest = fraction;
        blocker = id;
      }
    }
    if (!blocker) return site + 'the Sun was above the horizon and clear of Jupiter and the other large moons. Nearby terrain may still block it.';
    return site + skyNames[blocker] + (strongest === 0 ? ' blocked' : ' partly blocked') +
      ' the Sun. The shadow uses the displayed disks and simulated orbits.';
  }
  // Only a real center hit can nominate a destination. A near miss,
  // a list of visible moons or a reading at a marked site cannot.
  guide(question: string, turn: Sightline, scope: object, focus: (id: Body) => boolean) {
    const text = question.toLowerCase().trim().replace(/[.!?]+$/, '')
      .replace(/^(?:hey )?stella,? /, '').replace(/^(?:(?:can|could|would) (?:we|you) |please |let['’]s )/, '');
    const follow = /^(?:(?:take|fly) (?:me|us) there|fly there|go there|focus on it|visit it)$/.test(text);
    const direct = /^(?:focus on|fly to|go to|take (?:me|us) to|visit) (that moon|that planet|what (?:i['’]m|we['’]re) looking at)$/.exec(text);
    if (!follow && !direct)
      return this.answer(question, false, id => turn.remember(scope, id));

    let target = turn.recall(scope);
    if (direct) {
      let hit: Body | undefined;
      const reading = this.identify(id => { hit = id; });
      if (!hit) return reading;
      if (direct[1] === 'that moon' && hit === 'jupiter') return 'Jupiter is straight ahead. Center a moon first.';
      if (direct[1] === 'that planet' && hit !== 'jupiter') return skyNames[hit] + ' is a moon. Center Jupiter first.';
      target = hit;
    }
    if (!target) return 'Which world? Center it and ask “What am I looking at?”';
    turn.focused = focus(target);
    return turn.focused ? 'Focusing on ' + skyNames[target] + ' from orbit.' : 'Wait for the scene to settle.';
  }

  answer(question: string, marked: boolean | 'waypoint' = false, hit?: (id: Body) => void) {
    const text = question
      .toLowerCase()
      .replace(/[.,?!]/g, ' ')
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/^(?:hey )?stella /, '')
      .replace(/ (?:right now|now|from here|in the sky)$/, '');
    if (!marked && /^(?:what(?: is|['’]s) (?:blocking the sun|casting (?:that|the) shadow)|why (?:is it|did it (?:get|go)) (?:so )?dark|are we in (?:an eclipse|shadow)|is (?:there an eclipse|the sun (?:blocked|visible|up)))$/.test(text))
      return this.sunlight();
    if (!marked && /^(?:what (?:am i|are we) looking at|which (?:moon|planet) (?:is that|am i looking at|are we looking at)|what(?: is|['’]s) (?:that (?:moon|planet)|straight ahead|in the cent(?:er|re)))$/.test(text))
      return this.identify(hit);
    const prefix = marked === 'waypoint'
      ? 'From the marked spot at this moment in the model, '
      : marked ? 'From the marked spot in this model, '
      : 'In this ' + skyNames[this.site] + ' view when you asked, ';
    if (
      /^(?:which|what) (?:other )?moons (?:are (?:up|above the horizon|visible)|can (?:i|we) see)$/.test(text)
    ) {
      const { companions } = this;
      const readings = companions.map((id) => this.read(id));
      if (readings.some((r) => !r)) return 'Wait for the moons to appear.';
      const names = companions.filter((_, i) => !readings[i]?.blocked).map((id) => skyNames[id]);
      return (
        (marked ? prefix + 'among ' : 'Among ') +
        skyNames[this.site] +
        '’s three large neighbors, ' +
        (names.length
          ? new Intl.ListFormat('en').format(names) +
            (names.length === 1 ? ' was' : ' were') +
            ' at least partly above the horizon and not fully hidden by another disk.'
          : 'none cleared both Jupiter and the horizon.') +
        ' Ridges and camera direction can affect visibility.'
      );
    }
    const match =
      /^(?:where (?:is|was|can (?:i|we) see)|where['’]s|how high is|can (?:i|we) see|is) (io|europa|ganymede|callisto|jupiter)(?: (?:above the horizon|visible|behind jupiter|up))?$/.exec(
        text,
      );
    if (!match) return;
    if (match[1] === this.site) return (marked ? 'The marked spot is on ' : 'You are on ') + skyNames[this.site] + '.';
    const reading = this.read(match[1] as Body);
    if (!reading) return 'Wait for the descent to finish.';
    if (marked === 'waypoint' && match[1] === 'jupiter' && !reading.blocked) {
      const opening = this.jupiterSightline();
      if (opening === 'center') return prefix + reading.text + ' The center cleared the nearby terrain.';
      if (opening === null) return prefix + reading.text + ' I found no clear sightline past the nearby terrain.';
      if (opening) return prefix + reading.text + ' Part of the disk cleared the nearby terrain at about ' +
        Math.round(MathUtils.radToDeg(opening.altitude)) + '° above the horizon.';
    }
    if (!marked && match[1] === 'jupiter' && !reading.blocked) {
      const opening = this.jupiterWindow();
      if (opening === null) return prefix + reading.text + ' I could not find a clear view past the terrain here.';
      if (opening) {
        const side = opening.bearing === 0 ? '' : opening.bearing > 0 ? 'left of' : 'right of';
        const direction = side ? ' ' + Math.round(MathUtils.radToDeg(Math.abs(opening.bearing))) + '° ' + side + ' its center and' : '';
        return prefix + reading.text + ' Look' + direction + ' about ' +
          Math.round(MathUtils.radToDeg(opening.altitude)) + '° above the horizon for the exposed part.';
      }
    }
    return prefix + reading.text + (reading.blocked ? '' : ' Local terrain may obscure the view.');
  }
}

export function markedSkyQuestion(question: string) {
  const text = question
    .trim()
    .toLowerCase()
    .replace(/[.,!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:hey )?stella /, '')
    .replace(/ (?:right now|now)$/, '')
    .replace(/^(?:would|will) (jupiter|io|europa|ganymede|callisto) be /, 'is $1 ');
  const suffix = / (?:from there|there|(?:from|at) (?:the |that |this )?(?:marked )?(?:site|spot|marker))$/;
  if (!suffix.test(text)) return;
  const request = text.replace(suffix, '');
  const match =
    /^(?:(?:can|will|would|could) (?:we|i) see|where is|how high is|is) (jupiter|io|europa|ganymede|callisto)(?: visible| above the horizon)?$/.exec(request);
  if (match) return 'Where is ' + match[1] + '?';
  if (/^(?:which|what) (?:other )?moons (?:(?:can|could|will) (?:we|i) see|are (?:visible|above the horizon))$/.test(request))
    return 'Which moons are above the horizon?';
}
