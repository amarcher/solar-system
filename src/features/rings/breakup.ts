import { distanceRequest, firstSeparation, separation, type Fragment } from './fragmentDistance';

export const minutes = 180;
export const orbitRadii = [83000, 215000] as const;
// Keep the orbital radius ratio but leave room for magnified debris
// throughout the run, including its largest radial stretch midway.
export const orbitChart = {
  distanceScale: 0.79 / (orbitRadii[1] - orbitRadii[0]),
  maxIceScale: 0.00027,
  saturnRadius: 0.232,
};
export const orbitComparison = `At the start, the difference in Saturn’s pull across the same pile is about ${Math.round((orbitRadii[1] / orbitRadii[0]) ** 3)} times as strong on the closer orbit. Both piles are enlarged equally and Saturn is shown smaller to leave room for the ice. The arcs mark separate experiments lined up for comparison.`;
export const breakupHint =
  'Offer “show me a moon breaking apart” to test how Saturn’s tides affect a loose moon.';
export const breakupBrief =
  'Could a moon become a ring? Near Saturn, the pull changes enough across this loose pile of ice to separate the pieces. The inner pieces run ahead. The outer ones fall behind. Farther out, the pile’s own gravity holds it together. This stream could be the start of a ring. How Saturn’s rings formed is still uncertain.';
export const breakupLabel = 'Watch a moon break apart';

export function showBreakup(q: string) {
  return /^(?:stella,? )?(?:please )?(?:(?:can|could|would) (?:you|we) )?(?:show(?: me| us)?|watch|see|start|explore|replay) (?:how )?(?:(?:an?|the) )?(?:(?:ice |icy )?moon (?:breaking apart|breaks? apart|being torn apart|turns? into (?:a ring|rings))|moon breakup|tidal disruption|roche limit(?: experiment)?|ring formation)[.!?]?$/i.test(
    q.trim(),
  );
}

export class Breakup {
  chapter: 'ring-close' | 'ring-wide' = 'ring-close';
  time = 0;
  private fragment?: Fragment;
  private stop?: { time: number; metres: number };
  trails = false;
  pick?: (x: number, y: number) => false | 'close' | 'wide';
  private single?: { yaw: number; tilt: number; zoom: number };
  get paired() {
    return !!this.single;
  }
  get pairLabel() {
    return this.paired ? 'Return to one orbit' : 'Show both orbits';
  }
  showBoth(on = !this.paired) {
    if (on === this.paired) return;
    this.stop = undefined;
    if (on) {
      const { yaw, tilt, zoom } = this;
      this.single = { yaw, tilt, zoom };
      this.yaw = 0;
      this.tilt = Math.PI / 2;
      this.zoom = 1;
    } else this.restoreView();
    this.change();
  }
  private restoreView() {
    if (this.single) Object.assign(this, this.single);
    this.single = undefined;
  }
  bindPick(test: NonNullable<Breakup['pick']>) {
    this.pick = test;
    return () => {
      if (this.pick === test) this.pick = undefined;
    };
  }
  get traceLabel() {
    return this.trails ? 'Hide fragment trails' : 'Follow two pieces';
  }
  trace(enabled = !this.trails) {
    if (!enabled) this.stop = undefined;
    this.trails = enabled;
    this.change();
  }
  wide = false;
  status: 'loading' | 'ready' | 'failed' = 'loading';
  attempt = 0;
  yaw = -0.58;
  tilt = 0.82;
  zoom = 1;
  paused: boolean;
  private change: () => void;
  constructor(paused: boolean, change: () => void) {
    this.paused = paused;
    this.change = change;
  }
  get orbitLabel() {
    return this.wide ? 'Move closer to Saturn' : 'Move farther from Saturn';
  }
  get playLabel() {
    return this.time === minutes ? 'Replay breakup' : this.paused ? 'Resume breakup' : 'Pause breakup';
  }
  setStatus(status: Breakup['status'], fragment?: Fragment) {
    this.fragment = fragment;
    this.status = status;
    this.change();
  }
  advance(dt: number) {
    if (this.paused || this.status !== 'ready') return;
    const end = this.stop?.time ?? minutes;
    this.time = Math.min(end, this.time + dt * 9);
    if (this.time === end) {
      this.stop = undefined;
      this.paused = true;
      queueMicrotask(this.change);
    }
  }
  seek(t: number) {
    this.stop = undefined;
    this.time = Math.max(0, Math.min(minutes, t));
    this.paused = true;
    this.change();
  }
  replay() {
    this.stop = undefined;
    if (this.status === 'failed') {
      this.attempt++;
      this.status = 'loading';
      this.change();
      return;
    }
    this.time = 0;
    this.paused = false;
    this.change();
  }
  play(on = this.paused) {
    if (on && this.time === minutes) return this.replay();
    if (!on) this.stop = undefined;
    this.paused = !on;
    this.change();
  }
  compare(wide = !this.wide) {
    this.stop = undefined;
    this.restoreView();
    this.wide = wide;
    this.change();
  }
  private reading() {
    const fragment = this.fragment;
    if (!fragment) return '';
    const read = (wide: boolean) =>
      (wide ? 'wide orbit ' : 'close orbit ') + Math.round(separation(fragment, this.time, wide)) + ' m';
    const values = this.paired ? read(false) + ', ' + read(true) : read(this.wide);
    return (
      'At ' +
      this.time.toFixed(1) +
      ' simulated minutes, ' +
      values +
      '. These are 3D distances between the centers of the same two simulated blocks, rounded to metres. ' +
      (this.stop
        ? 'Playback will pause at ' +
          this.stop.metres +
          ' m on the ' +
          (this.wide && !this.paired ? 'wide' : 'close') +
          ' orbit. '
        : '')
    );
  }
  brief() {
    if (this.status === 'loading') return 'Loading the ice moon experiment. Wait for the scene.';
    if (this.status === 'failed') return 'The moon breakup data did not load. Offer “retry”.';
    return (
      '[Ice moon experiment] ' +
      (this.paired
        ? 'Both orbits at the same scale and time, 83,000 and 215,000 km from Saturn’s center. ' +
          orbitComparison +
          ' Select either pile for a close look. '
        : (this.wide ? 'Wide orbit, 215,000' : 'Close orbit, 83,000') +
          ' km from Saturn’s center. Offer “show both orbits” for a synchronized comparison. ') +
      (this.paused
        ? 'Paused at ' + Number(this.time.toFixed(1)) + ' simulated minutes. '
        : 'Three simulated hours in twenty seconds. ') +
      (this.trails ? this.reading() : '') +
      breakupBrief +
      (this.trails
        ? ' Gold traces the block that started nearer Saturn, blue the one farther out. The tracks follow the pieces relative to the orbiting center.' +
          (this.wide && !this.paired ? ' Compare the close orbit to see a larger separation.' :
            ' Offer “show me when they’re a kilometer apart”. In the comparison, distance commands use the close orbit.')
        : ' Offer “follow two pieces” to show how the inner and outer blocks separate.') +
      ' The model compares two runs with the same 603 ice blocks. No bonds, other moons or background rings. Offer “move farther from Saturn”, “move closer to Saturn”, “pause”, “show me the end” or “replay”. Switching orbits keeps elapsed time.'
    );
  }
  command(q: string) {
    const request = distanceRequest(q);
    if (request) {
      if (!this.fragment || this.status !== 'ready') return this.brief();
      const wide = !this.paired && this.wide;
      const orbit = wide ? 'wide' : 'close';
      const { metres, wait } = request;
      const from = wait && !this.paused ? this.time : 0;
      const time = firstSeparation(this.fragment, wide, metres, from, minutes);
      if (time === undefined)
        return (
          'The marked blocks on the ' +
          orbit +
          ' orbit do not reach that distance ' +
          (from ? 'in the remaining time. ' : 'in this three-hour simulation. ') +
          this.reading()
        );
      this.trails = true;
      if (wait && !this.paused && time > this.time) {
        this.stop = { time, metres };
        this.change();
      } else this.seek(time);
      return this.brief();
    }
    if (
      /^(?:how far apart(?: are (?:they|(?:the |these |those )?(?:two )?(?:blocks|pieces|fragments)))?|how far (?:have|did) (?:they|the pieces) spread|what(?:[’']s| is) the (?:gap|distance|separation)(?: between (?:them|the (?:two )?(?:blocks|pieces|fragments)))?)(?: right now| now)?$/.test(
        q,
      )
    ) {
      if (this.status !== 'ready') return this.brief();
      return (
        this.reading() +
        'This tracks two blocks. The full stream may extend farther.' +
        (this.trails ? '' : ' Offer “follow two pieces” to mark them.')
      );
    }
    if (
      /^(?:show(?: me| us)?|compare|see|watch) (?:the )?(?:both|two)(?: (?:orbits|runs|moons|experiments))?(?: at once| together| side by side)?$/.test(
        q,
      )
    )
      this.showBoth(true);
    else if (/^(?:return to |show (?:me )?|go back to )(?:just )?(?:one|a single) orbit$/.test(q))
      this.showBoth(false);
    else if (
      /^(?:measure (?:them|the (?:gap|distance|separation)(?: between (?:them|the pieces))?)|show (?:me )?(?:the )?(?:distance|separation|measurements))$/.test(
        q,
      ) ||
      /^(?:follow (?:the )?(?:two|2) (?:pieces|fragments|blocks)|(?:show|turn on) (?:me )?(?:the )?(?:fragment )?trails)$/.test(
        q,
      )
    )
      this.trace(true);
    else if (/^(?:hide|turn off) (?:the )?(?:(?:fragment )?trails|measurements|distance)$/.test(q)) this.trace(false);
    else if (
      /^(?:move |go |take (?:it|the moon) |move (?:it|the moon) )?(?:farther|further)(?: (?:away )?from saturn| away)?$|^(?:show me |try )?(?:the )?(?:wide|outer|far) orbit$/.test(
        q,
      )
    )
      this.compare(true);
    else if (
      /^(?:move |go |bring (?:it|the moon) |move (?:it|the moon) )?(?:closer|nearer)(?: to saturn)?$|^(?:show me |try )?(?:the )?(?:close|inner|near) orbit$/.test(
        q,
      )
    )
      this.compare(false);
    else if (/^(?:compare|switch orbits|switch back|show me the other orbit)$/.test(q)) this.compare();
    else if (/^(?:play|resume|pause)(?: the (?:experiment|breakup))?$/.test(q))
      this.play(!q.startsWith('pause'));
    else if (/^(?:replay|start over|retry|play it again)$/.test(q)) this.replay();
    else if (/^(?:show me |go to )?(?:the )?(?:end|result)$/.test(q)) this.seek(minutes);
    else if (/^(?:show me |go to )?(?:the )?(?:start|beginning)$/.test(q)) this.seek(0);
    else if (!/^(?:how|why|what|where|is |could |did |does )/.test(q)) return;
    return this.brief();
  }
}

// Versioned layout from scripts/assets/ice-moon.mjs. Positions are
// signed quarter metres, packed light channels are unsigned bytes.
export function decodeMoon(data: Int16Array) {
  const [count, frames, interval, scale] = data;
  if (
    count !== 603 ||
    frames !== minutes + 1 ||
    interval !== 60 ||
    scale !== 4 ||
    data.length !== 4 + count + 8 * count * frames
  )
    throw Error('Invalid ice moon paths');
  const radii = Float32Array.from(data.subarray(4, 4 + count), (v) => v / 100);
  function sample(time: number, wide: boolean, positions: Float32Array, light: Float32Array) {
    const frame = Math.min(Math.floor(time), frames - 2),
      blend = time - frame;
    let at = 4 + count + 4 * count * (frame + (wide ? frames : 0));
    let extent = 0;
    for (let i = 0; i < count; i++, at += 4) {
      const next = at + 4 * count;
      let r = 0;
      for (let k = 0; k < 3; k++) {
        const v = (data[at + k] + (data[next + k] - data[at + k]) * blend) / scale;
        positions[3 * i + k] = v;
        r += v * v;
      }
      extent = Math.max(extent, r);
      const a = data[at + 3] & 65535,
        b = data[next + 3] & 65535;
      light[i * 2] = ((a & 255) * (1 - blend) + (b & 255) * blend) / 255;
      light[i * 2 + 1] = ((a >> 8) * (1 - blend) + (b >> 8) * blend) / 255;
    }
    return Math.sqrt(extent);
  }
  function fragment(index: number, time: number, wide: boolean) {
    const frame = Math.min(Math.floor(time), frames - 2),
      blend = time - frame;
    const offset = 4 + count + 4 * (count * (frame + (wide ? frames : 0)) + index);
    const v = (axis: number) =>
      (data[offset + axis] * (1 - blend) + data[offset + axis + count * 4] * blend) / scale;
    return { x: v(0), y: v(1), z: v(2) };
  }
  return { count, radii, sample, fragment };
}
