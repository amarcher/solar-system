import { lunarBrief, lunarRequest, tideReading } from './lunarTide';
import { coastReading, coastRequest, latitudes, type Latitude } from './ringCoast';
import { earthRingCommand, ringedEarthRequest, ringCredit, shadowReading } from './earthRings';
import { MathUtils } from 'three';
import { preload } from '../../astronomy/AstronomyService';
import { geometry, orbitPath, seasonBoundaries, type SeasonalWorld } from './orbit';

export const worlds = ['uranus', 'saturn', 'earth'] as const;
export function seasonWorld(id?: string | null) {
  return worlds.find((world) => world === id);
}

export function seasonLaunch(path: string, search: string) {
  const params = new URLSearchParams(search);
  if (params.get('seasons') !== '1' || params.getAll('seasons').length !== 1) return;
  const world = seasonWorld(/^\/planets\/([a-z]+)$/.exec(path)?.[1]);
  if (world === 'earth' && (params.get('pale') === '1' || params.get('sky') === 'tonight')) return;
  if (world === 'saturn' && params.get('rings') === '1') return;
  return world;
}

export const credit =
  'A dated orbit and geographic poles. The worlds, haze, ring widths, Sun and spin speeds are illustrative. The amber tip marks geographic north. Each comparison plays one local year in the same time.';
export const source = 'https://science.nasa.gov/helio-and-you-seasons-on-earth-mars-and-beyond/';
const clean = (q: string) =>
  q
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
export function seasonRequest(message: string, local = false) {
  const q = clean(message);
  return (
    /^(?:show(?: me| us)?|watch|play|open|see|explore) (?:the )?(?:seasons (?:of|on) uranus|uranus['’]s? seasons|a year on uranus|uranus through (?:the )?seasons)$/.test(
      q,
    ) ||
    (local && /^(?:show(?: me)?|play|see|watch) (?:the )?(?:seasons|a year)$/.test(q))
  );
}
function namedExperiment(q: string) {
  const named = q.match(
    /^(?:(?:remove|turn off|take away) (earth|saturn|uranus)['’]s? (?:axial )?tilt|(earth|saturn|uranus) without (?:its |the )?tilt)$/,
  );
  return seasonWorld(named?.[1] ?? named?.[2]);
}

export function seasonEntry(message: string, local = false) {
  const q = clean(message);
  const lunar = lunarRequest(q);
  if (lunar) return { world: 'earth' as const, upright: false, lunar };
  if (coastRequest(q)) return { world: 'earth' as const, upright: false, ringed: true, coast: true };
  if (ringedEarthRequest(q)) return { world: 'earth' as const, upright: false, ringed: true };
  const experiment = namedExperiment(q.replace(/^show(?: me| us)? /, ''));
  if (experiment) return { world: experiment, upright: true };
  const target = q.match(
    /^(?:show(?: me| us)?|watch|play|open|see|explore) (?:the )?(?:seasons (?:of|on)|a year on) (earth|saturn|uranus)$/,
  );
  const world = seasonWorld(target?.[1]);
  if (world) return { world, upright: false };
  if (seasonRequest(message, local)) return { world: 'uranus' as const, upright: false };
}

function calculate(world: SeasonalWorld) {
  const times = seasonBoundaries(world);
  const orbit = orbitPath(world, times);
  const dates = times.map((t) => geometry(world, t));
  return { world, times, orbit, dates };
}
const cache = new Map<SeasonalWorld, ReturnType<typeof calculate>>();
export class Seasons {
  world: SeasonalWorld;
  readonly origin: SeasonalWorld;
  data?: ReturnType<typeof calculate>;
  failed = false;
  notes = false;
  upright = false;
  ringed = false;
  coast?: Latitude;
  lunar?: number;
  draggingMoon = false;
  lunarPoint?: (x: number, y: number) => number | undefined;
  private beforeTides?: { target: number; pitch: number; zoom: number; fraction: number; paused: boolean };
  moveMoon(percent = 100) {
    if (this.world !== 'earth' || !Number.isFinite(percent)) return;
    if (!this.lunar) {
      this.leaveCoast();
      const { target, pitch, zoom, fraction, paused } = this;
      this.beforeTides = { target, pitch, zoom, fraction, paused };
      this.target = this.pitch = this.fraction = 0;
      this.zoom = 1;
    }
    const next = MathUtils.clamp(Math.round(percent), 50, 150);
    if (next === this.lunar) return;
    this.lunar = next;
    this.changed();
  }
  leaveExperiment() {
    if (!this.lunar) return this.leaveCoast();
    this.draggingMoon = false;
    this.lunar = undefined;
    Object.assign(this, this.beforeTides);
    this.beforeTides = undefined;
    this.changed();
    return true;
  }
  private orbitalView?: { target: number; pitch: number; zoom: number };
  stand(latitude: Latitude = 30) {
    if (this.world !== 'earth' || !this.ringed) return;
    if (this.coast === undefined)
      this.orbitalView = { target: this.target, pitch: this.pitch, zoom: this.zoom };
    this.coast = latitude;
    this.target = latitude === 0 ? -1.36 : -0.37;
    this.pitch = latitude === 0 ? 0.36 : latitude === 15 ? 0.52 : latitude === 30 ? 0.31 : 0.14;
    this.zoom = 1;
    this.changed();
  }
  leaveCoast() {
    if (this.coast === undefined) return false;
    this.coast = undefined;
    if (this.orbitalView) Object.assign(this, this.orbitalView);
    this.orbitalView = undefined;
    this.changed();
    return true;
  }
  shiftLatitude(direction: number) {
    if (this.coast !== undefined)
      this.stand(
        latitudes[(latitudes.indexOf(this.coast) + direction + latitudes.length) % latitudes.length],
      );
  }
  get ringLabel() {
    return this.ringed ? 'Remove imaginary rings' : 'Give Earth rings';
  }
  setRings(value: boolean) {
    if (this.world !== 'earth' || this.ringed === value) return;
    if (!value) this.leaveCoast();
    this.ringed = value;
    this.changed();
  }
  get ringNote() {
    return this.ringed
      ? ringCredit +
          ' ' +
          (this.paused && this.data
            ? shadowReading(this.upright ? 0 : this.frame.latitude)
            : this.upright
              ? 'Sunlight runs along the ring plane.'
              : 'Watch the shadow move between hemispheres.')
      : '';
  }
  get tiltLabel() {
    return this.upright ? 'Restore natural tilt' : 'Straighten the axis';
  }
  setUpright(value: boolean) {
    if (!this.data || value === this.upright) return;
    this.upright = value;
    this.changed();
  }
  get comparison() {
    return (
      'What if the axis stood upright? The Sun stays over the equator. The dotted line marks the natural pole. The four dates still follow the real orbit.' +
      (this.world === 'uranus' ? ' Uranus still spins backwards.' : '')
    );
  }
  paused: boolean;
  close = false;
  target = 0.42;
  pitch = 0.56;
  zoom = 1;
  fraction = 0;
  readonly reduced: boolean;
  pick?: (x: number, y: number) => number | undefined;
  bindPicker(pick: NonNullable<Seasons['pick']>, lunarPoint?: Seasons['lunarPoint']) {
    this.lunarPoint = lunarPoint;
    this.pick = pick;
    return () => {
      this.pick = undefined;
      this.lunarPoint = undefined;
    };
  }
  select(index: number) {
    if (this.lunar) {
      if (index === 7) this.moveMoon(this.lunar === 100 ? 50 : this.lunar < 100 ? 150 : 100);
      if (index === 8) this.moveMoon();
      if (index >= 9 && index <= 11) this.moveMoon(50 * (index - 8));
      return;
    }
    if (index === 6) this.setUpright(!this.upright);
    else if (index === 4) this.toggle();
    else if (index === 5) {
      this.close = false;
      this.changed();
    } else if (index >= 0 && index < 4) this.stop(index);
  }
  get next() {
    return worlds[(worlds.indexOf(this.world) + 1) % worlds.length];
  }
  get nextName() {
    return this.next[0].toUpperCase() + this.next.slice(1);
  }
  get originName() {
    return this.origin[0].toUpperCase() + this.origin.slice(1);
  }
  constructor(reduced: boolean, origin: SeasonalWorld = 'uranus', upright = false, ringed = false) {
    this.origin = origin;
    this.ringed = origin === 'earth' && ringed;
    if (this.ringed) {
      this.close = true;
      this.target = 0.94;
      this.pitch = 0.65;
      this.zoom = 0.86;
    }
    this.world = origin;
    this.upright = upright;
    this.reduced = reduced;
    this.paused = reduced;
  }
  private listeners = new Set<() => void>();
  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };
  snapshot = () =>
    [
      this.world,
      !!this.data,
      this.failed,
      this.notes,
      this.upright,
      this.ringed,
      this.coast,
      this.lunar,
      this.paused,
      this.close,
      this.paused ? this.fraction : this.quarter,
    ].join('/');
  changed() {
    this.listeners.forEach((f) => f());
  }
  async start() {
    try {
      await preload();
      this.install(this.world);
    } catch {
      this.failed = true;
      this.changed();
    }
  }
  get name() {
    return this.world[0].toUpperCase() + this.world.slice(1);
  }
  get time() {
    const t = this.data?.times;
    return t ? t[0] + (t[4] - t[0]) * this.fraction : 0;
  }
  get quarter() {
    const times = this.data?.times;
    if (!times) return 0;
    return times.slice(1, 4).filter((t) => this.time >= t - 1).length;
  }
  private last?: ReturnType<typeof geometry> & { world: SeasonalWorld };
  get frame() {
    const time = this.time;
    if (this.last?.world !== this.world || this.last.time !== time)
      this.last = { world: this.world, ...geometry(this.world, time) };
    return this.last;
  }
  get reading() {
    if (!this.data) return this.failed ? 'Orbit data unavailable' : 'Loading orbit';
    if (this.lunar) return tideReading(this.lunar);
    if (this.coast !== undefined) return coastReading(this.coast);
    const at = this.frame;
    const date = new Date(at.time).toISOString().slice(0, 10);
    const angle = this.upright ? 0 : Math.abs(at.latitude);
    return (
      this.name +
      ' · ' +
      (this.upright ? 'Upright experiment · ' : '') +
      date +
      ' · ' +
      (angle < 0.05
        ? 'Sun over equator'
        : angle.toFixed(1) + '° ' + (at.latitude > 0 ? 'N' : 'S') + ' subsolar latitude')
    );
  }
  compare(world: SeasonalWorld) {
    if (!this.data || world === this.world) return;
    this.leaveExperiment();
    this.upright = false;
    this.ringed = false;
    this.install(world);
  }
  private install(world: SeasonalWorld) {
    const q = this.quarter;
    const initial = this.data?.times;
    const part = initial ? (this.time - initial[q]) / (initial[q + 1] - initial[q]) : 0;
    if (!cache.has(world)) cache.set(world, calculate(world));
    this.world = world;
    this.data = cache.get(world)!;
    const t = this.data.times;
    if (initial) this.fraction = (t[q] - t[0] + (t[q + 1] - t[q]) * part) / (t[4] - t[0]);
    this.changed();
  }
  seek(value: number) {
    if (!Number.isFinite(value)) return;
    this.fraction = MathUtils.clamp(value, 0, 1);
    this.paused = true;
    this.changed();
  }
  stop(index: number) {
    const t = this.data?.times;
    if (t) this.seek((t[index] - t[0]) / (t[4] - t[0]));
  }
  step(direction: number) {
    const t = this.data?.times;
    if (!t) return;
    const index = t.findIndex((date) => Math.abs(this.time - date) < 1000);
    this.stop(((index >= 0 ? index + direction : this.quarter + (direction > 0 ? 1 : 0)) + 4) % 4);
  }
  advance(dt: number) {
    if (this.paused || !this.data) return;
    const q = this.quarter;
    this.fraction = (this.fraction + Math.min(dt, 0.075) / 36) % 1;
    if (q !== this.quarter) this.changed();
  }
  drag(yaw: number, pitch = this.pitch) {
    this.target = yaw;
    this.pitch = MathUtils.clamp(pitch, -1.52, 1.52);
  }
  magnify(value: number) {
    this.zoom = MathUtils.clamp(value, 0.55, 2.1);
  }
  toggle() {
    this.close = !this.close;
    this.changed();
  }
  get season() {
    return ['winter', 'spring', 'summer', 'autumn'][this.fraction === 1 ? 0 : this.quarter];
  }
  brief(live = false) {
    if (!this.data) return this.reading;
    if (this.lunar) return lunarBrief(this.lunar) + (this.paused ? ' Paused.' : ' Spinning.');
    if (this.coast !== undefined)
      return (
        '[Ringed Earth sunset] ' +
        coastReading(this.coast) +
        ' Imaginary Earth, scaled Saturn bands. Looking up from an illustrated coast at sunset, looking west at the equator or south-southwest elsewhere. The setting Sun is westward. ' +
        (this.upright ? 'Hypothetical upright axis. ' : 'Natural tilt. ') +
        'Northern ' +
        this.season +
        '. ' +
        (this.paused ? 'Paused. ' : 'Playing a year of sunsets. ') +
        'Offer “go to the equator”, “show me 45 degrees north”, “next season” or “back to orbit”.'
      );
    const ringHint = this.ringed
      ? ' ' +
        this.ringNote +
        ' Earth has no real rings. Offer “stand beneath the rings”, “where is the ring shadow?” or “remove the rings”.'
      : this.world === 'earth'
        ? ' Offer “explore lunar tides” or “give Earth rings” for an imaginary comparison.'
        : '';
    if (this.upright) {
      return (
        '[Planetary seasons] ' +
        (this.paused || live ? this.reading : this.name) +
        '. Hypothetical upright axis. ' +
        this.comparison +
        ' There is no seasonal shift of sunlight between hemispheres. Distance from the Sun can still change. ' +
        (this.paused ? 'Paused. ' : 'Playing. ') +
        'Offer “restore natural tilt”. Selecting another world restores its natural tilt.' +
        ringHint
      );
    }
    return (
      '[Planetary seasons] ' +
      (this.paused || live ? this.reading : this.name) +
      '. Northern ' +
      this.season +
      '. ' +
      this.data.orbit.tilt.toFixed(1) +
      '° spin tilt. ' +
      (this.paused ? 'Paused. ' : 'Playing one local year in 36 seconds. ') +
      credit +
      ' Compare matching points in each season. ' +
      (this.world === 'earth'
        ? 'The Earth comparison follows one Earth year. '
        : 'One orbit here takes about ' +
          Math.round((this.data.times[4] - this.data.times[0]) / 31557600000) +
          ' Earth years. ') +
      (this.world === 'uranus'
        ? 'Uranus turns backwards. The spin axis points opposite the marked geographic north pole. During each polar summer the Sun stays up for decades at that pole. '
        : '') +
      ' At equinox the Sun is directly above the equator. At a solstice the Sun reaches its greatest angular distance from the equator. Offer “straighten the axis”, “northern summer”, “equinox”, “compare Earth”, “compare Saturn”, “closer”, “whole orbit” or “resume”.' +
      ringHint
    );
  }
  command(message: string, back: () => unknown) {
    const q = clean(message).replace(/^(?:show(?: me| us)?|go to|jump to|stop at) (?:the )?/, '');
    const distance = lunarRequest(clean(message), !!this.lunar);
    if (distance && this.data) {
      this.compare('earth');
      this.moveMoon(distance);
      return this.brief();
    }
    if (this.lunar) {
      if (/^(?:(?:go )?back(?: to (?:orbit|earth|seasons))?|return to orbit|whole orbit)$/.test(q)) {
        this.leaveExperiment();
        return this.brief();
      } else if (/^(?:pause|stop|freeze)$/.test(q)) this.paused = true;
      else if (/^(?:play|resume|continue)$/.test(q)) this.paused = false;
      else if (
        /^(?:what am i seeing|how (?:much stronger|strong (?:is the tide|are the tides)|far (?:away )?is the moon)|why (?:two bulges|both sides))$/.test(
          q,
        )
      )
        return this.brief();
      else if (
        earthRingCommand(clean(message)) ||
        coastRequest(clean(message)) ||
        namedExperiment(q) ||
        /^compare (earth|saturn|uranus)$/.test(q)
      )
        this.leaveExperiment();
      else return;
      if (this.lunar) {
        this.changed();
        return this.brief();
      }
    }
    if (this.coast !== undefined) {
      if (
        /^(?:(?:go )?back(?: to (?:orbit|the globe))?|return to orbit|whole orbit|pull back|zoom out)$/.test(
          q,
        )
      ) {
        this.leaveCoast();
        return 'Back at the globe. ' + this.brief(true);
      }
      if (/^(?:zoom in|closer|close up)$/.test(q))
        return 'Drag or pinch to frame the sky on screen. In VR look around with your head.';
      if (/^(?:where am i|how high are the rings|what latitude is this)$/.test(q)) return this.brief(true);
      const site = q.match(/^(?:the )?(equator|0|15|30|45|60)(?: ?(?:degrees?|°))?(?: north|n)?$/);
      if (site) {
        this.stand(latitudes.find((n) => n === Number(site[1])) ?? 0);
        return this.brief(true);
      }
    }
    if (/^(?:go )?back$/.test(q) || q === 'back to ' + this.origin || q === 'go back to ' + this.origin) {
      back();
      return 'Returning to ' + this.originName + '.';
    }
    if (!this.data) return this.reading;
    if (
      coastRequest(clean(message)) ||
      (this.ringed && /^(?:the )?rings from (?:the )?(?:ground|surface|beach)$/.test(q))
    ) {
      this.compare('earth');
      this.setRings(true);
      this.stand();
      return this.brief(true);
    }
    const rings = earthRingCommand(clean(message));
    if (rings === 'earth') {
      this.leaveCoast();
      this.compare('earth');
    }
    if (rings && this.world === 'earth') {
      if (rings === 'shadow')
        return this.ringed
          ? shadowReading(this.upright ? 0 : this.frame.latitude)
          : 'No imaginary rings are shown. Offer “give Earth rings”.';
      if (rings === 'explain')
        return (
          'Earth has no rings. ' +
          (this.ringed
            ? 'This imagined pattern borrows the Cassini Division, the gap between Saturn’s A and B rings.'
            : 'Offer “give Earth rings” to try the illustration.')
        );
      this.setRings(rings !== 'off');
      return (this.ringed ? 'Imaginary rings on. ' : 'Imaginary rings off. ') + this.brief(true);
    }
    const straighten =
      /^(?:(?:straighten|stand up) (?:the |its )?(?:spin )?axis|(?:remove|turn off|take away) (?:the |its )?(?:axial )?tilt|(?:zero|no) tilt|(?:it |the planet )?without (?:its |the )?tilt)$/.test(
        q,
      );
    const restore =
      /^(?:(?:restore|bring back|reset) (?:the |its )?(?:natural |real |axial )?tilt|put (?:the |its )?tilt back|tilt it back)$/.test(
        q,
      );
    const named = namedExperiment(q);
    if (straighten || restore || named) {
      if (named) this.compare(named);
      this.setUpright(!restore);
      return this.brief(true);
    }
    const compare = q.match(/^(?:compare (?:with |to )?|switch to )(uranus|saturn|earth)$/);
    if (compare) this.compare(compare[1] as SeasonalWorld);
    else if (
      /^(?:northern summer|northern summer solstice|north(?:ern)? (?:summer )?solstice|summer solstice)$/.test(
        q,
      )
    )
      this.stop(2);
    else if (/^(?:southern summer|northern winter|winter solstice|southern solstice)$/.test(q)) this.stop(0);
    else if (/^(?:(?:spring|northern spring|first) )?equinox$/.test(q)) this.stop(1);
    else if (/^(?:autumn|fall|second) equinox$/.test(q)) this.stop(3);
    else if (q === 'next season' || q === 'next reference date') this.step(1);
    else if (q === 'previous season' || q === 'previous reference date') this.step(-1);
    else if (/^(?:pause|stop|freeze)$/.test(q)) this.paused = true;
    else if (/^(?:play|resume|continue)$/.test(q)) this.paused = false;
    else if (/^(?:closer|zoom in|close up)$/.test(q)) this.close = true;
    else if (/^(?:whole orbit|pull back|zoom out)$/.test(q)) this.close = false;
    else if (!/^(?:what (?:season|year) is it|where is the sun|what am i seeing)$/.test(q)) return;
    this.changed();
    return this.brief(true);
  }
}
