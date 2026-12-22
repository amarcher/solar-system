import {
  doubleBrief,
  doubleCommand,
  doubleEclipse,
  shadowCursor,
  shadowDuration,
  shadowStage,
  shadowTime,
  type ShadowLaunch,
} from '../astronomy/doubleEclipse';
import { MathUtils } from 'three';
import { preload } from '../astronomy/AstronomyService';
import { inShadow, moonCenters, shadowCommand } from '../astronomy/jovianLight';
import {
  approachSeconds,
  approachTime,
  comparePull,
  meetingDistance,
  meetingRequest,
  nextMeeting,
  pairNames,
  relativePull,
  resolveMeeting,
  thirdLongitude,
  thirdMoon,
  type Comparison,
  type MeetingLink,
  type Pair,
} from '../astronomy/jovianMeetings';

export const approachTitle = 'Jupiter’s moon approaches';
export const approachNote =
  'Astronomy Engine positions at the displayed UTC time. Rings trace one orbit. Bodies enlarged. Amber faces the Sun. Blue traces the projected shadow. Bars mark eclipses by Jupiter. Fill light and map orientation are illustrative. Each curve starts at 1× at opposition. Direct tidal gradient excludes Jupiter. Neither curve measures heat.';
export { trio, type Orbiter } from '../astronomy/jovianLight';
export function positions(time: number) {
  return moonCenters(time).map((p) => p.divideScalar(1070400));
}

export class JovianApproach {
  comparison?: Comparison;
  double = false;
  pair: Pair;
  fraction = 0;
  paused = true;
  failed = false;
  graph = true;
  notes = false;
  target = 0;
  pitch = 1.04;
  zoom = 1;
  private listeners = new Set<() => void>();
  private reduced: boolean;
  constructor(pair: Pair, reduced: boolean) {
    this.pair = pair;
    this.reduced = reduced;
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  snapshot = () =>
    [
      this.comparison?.alignment,
      this.pair,
      this.failed,
      this.paused,
      this.notes,
      this.graph,
      this.paused ? this.fraction : this.double ? shadowStage(this.time) : '',
    ].join('/');
  changed() {
    this.listeners.forEach((fn) => fn());
  }
  async load(link?: MeetingLink, replay?: ShadowLaunch) {
    try {
      await preload();
      if (replay) {
        const { comparison, both } = doubleEclipse();
        this.double = true;
        this.comparison = comparison;
        this.pair = 'inner';
        if (replay.instant !== undefined || this.reduced) this.seek(shadowCursor(replay.instant ?? both));
        else this.play(true);
      } else if (link) {
        const result = resolveMeeting(link);
        if (!result) throw Error('Invalid crossing');
        this.pair = link.pair;
        this.comparison = result;
        this.seek((link.instant - result.opposition) / (result.alignment - result.opposition));
      } else {
        this.watch(this.pair, Date.now());
        if (!this.comparison) throw Error('No encounter found');
      }
    } catch {
      this.failed = true;
      this.changed();
    }
  }
  get time() {
    if (this.double) return shadowTime(this.fraction);
    return this.comparison ? approachTime(this.comparison, this.fraction) : 0;
  }
  get reading() {
    const distance = meetingDistance(this.pair, this.time);
    return { ...relativePull(this.comparison!.far, distance), distance };
  }
  watch(pair: Pair, start = this.pair === pair ? this.comparison!.alignment : this.time) {
    const alignment = nextMeeting(pair, start);
    const comparison = alignment && comparePull(pair, alignment);
    if (!comparison) return 'No encounter found for that date.';
    this.pair = pair;
    this.comparison = comparison;
    this.fraction = this.reduced ? 1 : 0;
    this.paused = this.reduced;
    this.changed();
    return this.brief();
  }
  seek(value: number) {
    this.paused = true;
    this.fraction = MathUtils.clamp(value, 0, 1);
    this.changed();
  }
  play(restart = false) {
    if (restart || this.fraction >= 1) this.fraction = 0;
    this.paused = false;
    this.changed();
  }
  tick(dt: number) {
    if (this.paused || !this.comparison) return;
    const stage = this.double ? shadowStage(this.time) : undefined;
    this.fraction += Math.min(0.1, dt) / (this.double ? shadowDuration : approachSeconds);
    if (this.fraction >= 1) this.seek(1);
    else if (this.double && stage !== shadowStage(this.time)) this.changed();
  }
  drag(yaw: number, pitch = this.pitch) {
    this.target = yaw;
    this.pitch = MathUtils.clamp(pitch, -Math.PI / 2, Math.PI / 2);
  }
  magnify(zoom: number) {
    this.zoom = MathUtils.clamp(zoom, 0.55, 1.42);
  }
  brief() {
    if (this.failed) return 'Dated encounter unavailable. Go back to Jupiter.';
    if (!this.comparison) return 'Preparing the dated Jupiter encounter. Wait for the orbital data.';
    if (this.double) return doubleBrief(this.time, this.paused);
    const { distance, ratio, gradient } = this.reading;
    const angle = thirdLongitude(this.pair, this.time);
    return (
      '[Dated Jupiter encounter] ' +
      pairNames[this.pair] +
      (this.paused ? ' paused' : ' playing') +
      ' at ' +
      new Date(this.time).toISOString() +
      '. Alignment at ' +
      new Date(this.comparison.alignment).toISOString() +
      '. Separation ' +
      Math.round(distance).toLocaleString('en-US') +
      ' km. ' +
      'Compared with the preceding opposition, mutual pull is ' +
      ratio.toFixed(1) +
      ' times as strong and the direct tidal gradient is ' +
      gradient.toFixed(1) +
      ' times as strong. ' +
      thirdMoon[this.pair] +
      ' is ' +
      Math.abs(angle).toFixed(1) +
      ' degrees ' +
      (angle < 0 ? 'behind' : 'ahead of') +
      ' Europa in orbital longitude. ' +
      (this.graph
        ? 'Select the graph to scrub. Gold dashes show force, blue shows the gradient. '
        : 'Graph hidden. ') +
      (inShadow(this.time) || 'No moon center') +
      ' in Jupiter’s shadow. Offer “show me the next eclipse”. ' +
      approachNote +
      ' Force scales as inverse distance squared, the gradient as inverse distance cubed. Repeated tugs help keep the orbits oval so Jupiter flexes the moons. Offer “play the full approach”, “show the other pair” or “go back”.'
    );
  }
  command(message: string, back: () => unknown) {
    const text = message
      .toLowerCase()
      .trim()
      .replace(/[.?!]+$/, '');
    if (/^(?:go back|back|back to jupiter|return to jupiter)$/.test(text)) {
      back();
      return 'Returning to Jupiter.';
    }
    if (!this.comparison) return this.brief();
    if (this.double) {
      if (/^(?:show|hide) (?:the )?(?:eclipse )?timeline$/.test(text)) {
        this.graph = text.startsWith('show');
        this.changed();
        return this.brief();
      }
      return doubleCommand(
        message,
        this.time,
        this.paused,
        (v) => this.seek(v),
        (restart) => this.play(restart),
      );
    }
    const eclipse = shadowCommand(message, this.comparison, this.time, (v) => this.seek(v));
    if (eclipse) return eclipse;
    const cue = meetingRequest(message, this.pair);
    if (cue?.action === 'watch') return this.watch(cue.pair);
    if (cue?.action === 'predict') {
      const when = nextMeeting(cue.pair, this.time);
      return when
        ? pairNames[cue.pair] +
            ' next share a longitude at ' +
            new Date(when).toISOString() +
            '. Clock unchanged.'
        : undefined;
    }
    if (cue?.action === 'alignment') this.seek(1);
    else if (cue?.action === 'opposition') this.seek(0);
    else if (cue?.action === 'replay' || text === 'replay') this.play(true);
    else if (cue?.action === 'resume' || /^(?:play|resume)$/.test(text)) this.play();
    else if (cue?.action === 'pause' || text === 'pause') this.seek(this.fraction);
    else if (cue?.action === 'hide' || cue?.action === 'graph') {
      this.graph = cue.action === 'graph';
      this.changed();
    } else if (/^(?:go to|show me|pause at) (?:the )?(?:midpoint|halfway point)$/.test(text)) this.seek(0.5);
    else if (!cue && !/^(?:how far apart|why|what do the (?:lines|colors)|how strong)/.test(text)) return;
    return this.brief();
  }
}
