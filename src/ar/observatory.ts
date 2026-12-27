import { nextPair, noPair, pairAnswer, pairRequest, pairLabel, type MoonPair } from '../astronomy/moonPair';
import { meteorRequest, meteorNight, meteorBrief, meteorPlan, noMeteors, noUpcoming, meteorNote, type MeteorAction, type MeteorNight } from '../astronomy/meteors';
import { beltBearing, beltRequest, beltStory, nextBelt, noBelt } from '../astronomy/twilight';
import { Vector3 } from 'three';
import { getHorizontalPosition, nextDarkSky, preload } from '../astronomy/AstronomyService';
import { DEFAULT_OBSERVER, type ObserverLocation } from '../astronomy/types';
import { compassPoint } from '../astronomy/skyFinder';

export const ceilingRequest = (q: string) =>
  /^(?:put|show|open|project) (?:the )?(?:night sky|stars|sky|tonight['’]?s sky) (?:on|onto|across) (?:the |my )?ceiling$/.test(
    clean(q),
  );
export const targets = ['jupiter', 'venus', 'moon', 'saturn', 'mars', 'mercury', 'uranus', 'neptune', 'sun'];
export function siteFromNormal(n: Vector3): ObserverLocation {
  return {
    latitude: (Math.asin(Math.max(-1, Math.min(1, n.y))) * 180) / Math.PI,
    longitude: (Math.atan2(-n.z, n.x) * 180) / Math.PI,
    elevation: 0,
  };
}
const clean = (q: string) =>
  q
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
export function nightRequest(q: string) {
  return /^(?:show(?: me| us)?|open|see|visit|look at|take me to) (?:the )?(?:night sky|tonight['’]?s sky(?: from (?:here|there|greenwich|this spot))?|sky tonight|sky from here|sky from this spot|sky from there|sky from earth|sky from greenwich|earth['’]?s sky)$/.test(
    clean(q),
  );
}
export const skyReturn = (q: string) =>
  /^(?:return to|go back to|take me back to|restore) (?:the |my )?(?:launch moment|night sky|sky|observatory)$/.test(
    clean(q),
  );
export function fromSky(q: string) {
  const id = clean(q).match(/^(?:fly|go|take me|travel) to (?:the )?(\w+)$/)?.[1];
  if (id && targets.includes(id)) return id;
}
export const title = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);
export class Observatory {
  time = 0;
  meteor?: MeteorNight;
  pair?: MoonPair;
  pairNotice?: string;
  private beforeObservation?: {
    time: number;
    running: boolean;
    selected: string;
    ceiling: boolean;
    twilight?: 'dusk' | 'dawn';
  };
  // Read between the one-second catalogue updates without moving the
  // clock twice. The same anchor drives tick() and the live streaks.
  preciseTime = () => this.time + (this.running ? Date.now() - this.anchor : 0);
  private suggestedNight?: MeteorNight;
  get canReplay() {
    return !!this.suggestedNight;
  }
  private clearObservation() {
    this.meteor = undefined;
    this.pair = undefined;
    this.pairNotice = undefined;
    this.beforeObservation = undefined;
  }
  private rememberSky() {
    this.beforeObservation ??= {
      time: this.preciseTime(),
      running: this.running,
      selected: this.selected,
      ceiling: this.ceiling,
      twilight: this.twilight,
    };
  }
  restoreSky() {
    if (!this.beforeObservation) return;
    const original = this.beforeObservation;
    this.clearObservation();
    Object.assign(this, original);
    this.anchor = Date.now();
    this.refresh();
    return 'Returned to the original sky and clock.';
  }
  playMeteors(request: Exclude<MeteorAction, 'explain'>) {
    if (request === 'when') return meteorPlan(meteorNight('next', this.site));
    if (request === 'stop') return this.meteor ? this.restoreSky() : undefined;
    if (this.pair) return 'Say “restore my sky” before starting a meteor replay.';
    const night = meteorNight(request, this.site);
    if (!night) return request === 'next' ? noUpcoming : noMeteors;
    this.rememberSky();
    this.pair = undefined;
    this.pairNotice = undefined;
    this.meteor = night;
    this.selected = '';
    this.ceiling = false;
    this.twilight = undefined;
    this.time = +night.date;
    this.anchor = Date.now();
    this.running = !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.refresh();
    const turn = ((night.azimuth - this.bearing + 540) % 360) - 180;
    return (
      meteorBrief(night) +
      (this.window
        ? ' Centered in the sky window.'
        : ' From the original forward direction, look ' +
          Math.round(Math.abs(turn)) +
          ' degrees ' +
          (turn < 0 ? 'left' : 'right') +
          ' and up.')
    );
  }
  ready = false;
  failed = false;
  room = true;
  ceiling = false;
  running = false;
  private anchor = 0;
  get window() {
    return this.room && !this.ceiling;
  }
  lines = false;
  notes = false;
  selected = '';
  twilight?: 'dawn' | 'dusk';
  get archBearing() {
    return this.twilight ? beltBearing(new Date(this.time), this.site) : undefined;
  }
  yaw = 0;
  bearing = 0;
  sky: ReturnType<typeof positions> = [];
  private listeners = new Set<() => void>();
  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };
  snapshot = () =>
    [
      this.ready,
      this.failed,
      this.room,
      this.lines,
      this.notes,
      this.ceiling,
      this.running,
      Math.floor(this.time / 60000),
      this.selected,
      this.twilight,
      this.meteor?.name,
      this.pair?.id,
      this.pairNotice,
    ].join('/');
  changed() {
    this.listeners.forEach((f) => f());
  }
  site: ObserverLocation;
  constructor(site = DEFAULT_OBSERVER) {
    this.site = site;
  }
  async start(now = new Date()) {
    try {
      await preload();
      this.suggestedNight = meteorNight('either', this.site, +now);
      const dusk = nextDarkSky(now, this.site);
      this.running = !dusk;
      this.anchor = now.getTime();
      this.time = (dusk ?? now).getTime();
      this.ready = true;
      this.refresh();
    } catch {
      this.ready = false;
      this.failed = true;
      this.changed();
    }
  }
  get up() {
    return this.sky.filter((b) => b.altitude > 0);
  }
  get target() {
    return this.up.find((b) => b.id === this.selected);
  }
  showPair() {
    if (this.meteor) return 'Stop the meteor shower first to restore your sky.';
    const pair = this.pair ?? nextPair(new Date(this.time),this.site);
    if (!pair) {
      this.pairNotice = noPair;
      this.changed();
      return noPair;
    }
    this.pairNotice = undefined;
    this.rememberSky();
    this.meteor = undefined;
    this.twilight = undefined;
    this.pair = pair;
    this.selected = pair.id;
    this.ceiling = false;
    this.time = +pair.center;
    this.running = false;
    this.refresh();
    const turn = ((pair.mid.azimuth - this.bearing + 540) % 360) - 180;
    return pair.description + (this.window ? ' Centered in the sky window.' :
      ' From the original forward direction, look ' + Math.round(Math.abs(turn)) +
      ' degrees ' + (turn<0?'left':'right') + ' and ' + Math.round(pair.mid.altitude) +
      ' degrees up.') + ' Offer “restore my sky”.';
  }
  refresh() {
    if (this.pair && Math.abs(this.time - +this.pair.center) > this.pair.half) this.clearObservation();
    if (this.meteor && (this.time < +this.meteor.date || this.time >= +this.meteor.date + 3600000)) {
      this.clearObservation();
    }
    this.sky = positions(this.site, new Date(this.time));
    const sun = this.sky.find((b) => b.id === 'sun')!;
    if (sun.altitude >= 0 || sun.altitude < -8) this.twilight = undefined;
    if (!this.target && !this.twilight && !this.meteor)
      this.selected = this.up.find((b) => b.altitude > 6 && b.altitude < 65)?.id ?? this.up[0]?.id ?? '';
    if (!this.bearingSet) {
      this.bearing = this.target?.azimuth ?? 0;
      this.bearingSet = true;
    }
    this.changed();
  }
  private bearingSet = false;
  tick(now = Date.now()) {
    if (!this.running || !this.ready || now === this.anchor) return;
    this.time += now - this.anchor;
    this.anchor = now;
    this.refresh();
  }
  setRunning(play: boolean) {
    if (this.meteor && this.running) this.time = this.preciseTime();
    this.running = play;
    this.anchor = Date.now();
    this.changed();
  }
  now() {
    this.clearObservation();
    this.twilight = undefined;
    this.time = Date.now();
    this.setRunning(true);
    this.refresh();
  }
  step(hours: number) {
    this.pairNotice = undefined;
    if (this.ready) {
      this.twilight = undefined;
      this.time += hours * 3600000;
      this.refresh();
    }
  }
  next() {
    this.clearObservation();
    this.twilight = undefined;
    const list = this.up;
    if (list.length) this.selected = list[(list.findIndex((b) => b.id === this.selected) + 1) % list.length].id;
    this.changed();
  }
  get place() {
    return this.site === DEFAULT_OBSERVER ? 'Greenwich' : 'Marked Earth site';
  }
  get reading() {
    const b = this.target;
    return (
      this.place +
      ' · ' +
      new Date(this.time).toISOString().slice(0, 16).replace('T', ' ') +
      ' UTC' +
      (this.pair ? ' · Moon and '+this.pair.name : '') +
      (this.meteor ? ' · ' + this.meteor.name + ' · ' + meteorNote : '') +
      (b ? ' · ' + title(b.id) + ' ' + compassPoint(b.azimuth) + ' ' + Math.round(b.altitude) + '°' : '')
    );
  }
  brief() {
    if (!this.ready) return this.failed ? 'Sky unavailable. Go back to Earth.' : 'Loading the Earth sky.';
    return (
      '[Earth observatory] ' +
      this.reading +
      (this.running ? '. Clock moving at real-time speed. ' : '. Paused. ') +
      (this.pair ? this.pair.description + ' Offer “restore my sky”. ' : 'Offer “' + pairLabel + '”. ') +
      (this.room && this.ceiling
        ? 'Ceiling sky above passthrough. '
        : this.room
          ? 'Circular room window. Choose Go to space to look all around.'
          : 'Immersive. Turn your head freely. Say “rise above Earth” to stop and look down on the way to the selected light.') +
      (this.twilight
        ? ' Belt of Venus at ' + this.twilight + '. ' + beltStory
        : ' Offer “Show me the Belt of Venus” for twilight.') +
      (this.meteor
        ? ' ' + meteorBrief(this.meteor)
        : this.canReplay
          ? ' Offer “When is the next meteor shower?” for a selected viewing hour here, then “Show me the next meteor shower” only on request.'
          : '') +
      ' Up now: ' +
      this.up
        .map((b) => title(b.id) + ' ' + compassPoint(b.azimuth) + ' ' + Math.round(b.altitude) + '°')
        .join(', ') +
      '. Use “show the sky now”, “pause”, “resume”, “one hour later”, “one hour earlier”, “find” plus a planet to mark it, “next object”, “fly to” plus a visible body or “back to Earth”. Simulated bearings, enhanced discs and illustrative terrain. Never assume the marked site is home.'
    );
  }
  command(message: string, back: () => unknown) {
    const q = clean(message);
    if (/^(?:go )?back to (?:the )?(?:earth|globe)$/.test(q)) {
      back();
      return 'Returning to the Earth globe.';
    }
    if (!this.ready) return;
    if (this.pair && skyReturn(message)) return this.restoreSky();
    if (pairRequest(message)) return this.showPair();
    const measure=pairAnswer(q,this.pair,new Date(this.time),this.site);
    if (measure) return measure;
    const shower = meteorRequest(message);
    if (shower === 'explain' && this.meteor) return meteorBrief(this.meteor);
    if (shower && shower !== 'explain') return this.playMeteors(shower);
    const belt = beltRequest(message);
    if (belt === 'explain') return beltStory;
    if (belt) {
      const at = nextBelt(new Date(this.time), this.site, belt);
      if (!at) return noBelt;
      this.clearObservation();
      this.time = +at;
      this.running = false;
      this.ceiling = false;
      this.selected = '';
      this.twilight = belt;
      this.refresh();
      // Reframe the room window only. Keep the wearer's compass stable.
      const turn = ((this.archBearing! - this.bearing + 540) % 360) - 180;
      const direction = this.window
        ? 'Centered in the sky window.'
        : 'From the original forward direction look ' +
          Math.round(Math.abs(turn)) +
          ' degrees ' +
          (turn < 0 ? 'left' : 'right') +
          ', just above the horizon.';
      return 'Paused at ' + belt + '. ' + direction + ' ' + beltStory;
    }
    const locate = q.match(/^(?:find|point out|show me|where is|where['’]s) (?:the )?(\w+)$/)?.[1];
    if (locate && targets.includes(locate)) {
      const b = this.up.find((body) => body.id === locate);
      if (!b) return title(locate) + ' is below the horizon here. Stay in the sky.';
      this.twilight = undefined;
      this.clearObservation();
      this.selected = locate;
      this.changed();
      const offset = ((b.azimuth - this.bearing + 540) % 360) - 180;
      return (
        title(locate) +
        ' is circled, ' +
        Math.round(b.altitude) +
        ' degrees up. ' +
        (this.window
          ? 'Window centered near the target.'
          : 'From the original forward direction, ' +
            Math.round(Math.abs(offset)) +
            ' degrees ' +
            (offset < 0 ? 'left' : 'right') +
            '.') +
        ' Stay here. Do not navigate.'
      );
    }
    if (/^(?:pause|stop)(?: the sky| time)?$/.test(q)) this.setRunning(false);
    else if (/^(?:play|resume)(?: the sky| time)?$/.test(q)) this.setRunning(true);
    else if (/^(?:show(?: me)? )?(?:the )?sky (?:right )?now$/.test(q)) this.now();
    else if (this.room && ceilingRequest(q)) {
      this.ceiling = true;
      this.changed();
    } else if (this.room && /^(?:show|open|back to) (?:the )?sky window$/.test(q)) {
      this.ceiling = false;
      this.changed();
    } else if (/^(?:go )?(?:one|an|1) hour (?:later|forward|ahead)$/.test(q)) this.step(1);
    else if (/^(?:go )?(?:one|an|1) hour (?:earlier|back)$/.test(q)) this.step(-1);
    else if (/^(?:show me the )?next (?:object|target)$/.test(q)) this.next();
    else if (/^(?:show|hide) (?:the )?constellations?$/.test(q)) {
      this.lines = q.startsWith('show');
      this.changed();
    } else if (/^(?:what(?: is|’s|'s) (?:up|visible|in the sky)|where am i|what time is it)$/.test(q))
      return this.brief();
    else return;
    return this.brief();
  }
}
export function positions(site: ObserverLocation, date: Date) {
  return targets.map((id) => {
    const { azimuth, altitude } = getHorizontalPosition(id, date, site);
    const direction = new Vector3().setFromSphericalCoords(
      1,
      ((90 - altitude) * Math.PI) / 180,
      ((180 - azimuth) * Math.PI) / 180,
    );
    return { id, azimuth, altitude, direction };
  });
}
