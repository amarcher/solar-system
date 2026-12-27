import type { OceanLink, OceanStop } from './link';
import type { useOceanSound } from './oceanSound';
import { MathUtils } from 'three';

export type Sea = 'europa' | 'enceladus';
export const europaRoute = '/planets/jupiter/moons/europa';
export const probeZ = -4.25;
export const probeSource = 'https://science.nasa.gov/science-research/science-enabling-technology/digging-deeper-to-find-life-on-ocean-worlds/';
export const probeNote = 'A cryobot would use heat to melt through ice. This imagined design shows the last part of the trip in seconds. The blue ring is a lamp.';
export const sources = {
  europa: 'https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/',
  enceladus:
    'https://www.jpl.nasa.gov/news/spacecraft-data-suggest-saturn-moons-ocean-may-harbor-hydrothermal-activity/',
};
export const credit =
  'Artist’s impression under probe lights. Sounds, ice, currents, rocks and possible vents are imagined. Depths are compressed. No camera has visited these waters.';
function clean(message: string) {
  return message
    .toLowerCase()
    .trim()
    .replace(/[.?!]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:we|you|i) )?(?:please )?/, '');
}
export function probeRequest(message: string) {
  return /^(?:(?:show|replay|watch|follow|launch|start)(?: me| us)? (?:the |a )?(?:europa )?cryo ?bot|melt through (?:europa['’]s |the )?ice)$/.test(clean(message));
}
export function diveRequest(message: string, local?: string): Sea | undefined {
  const match = clean(message).match(
    /^(?:dive|go|take me|take us|show me|explore|visit) (?:down )?(?:(?:to|into|under|beneath|below|through) )?(?:the )?(?:(europa|enceladus)(?:['’]s?)? )?(?:subsurface |hidden )?(?:ice|ocean|water)(?: (?:on|of|under) (europa|enceladus))?$/,
  );
  if (!match) return;
  const body = match[1] ?? match[2] ?? local;
  if (body === 'europa' || body === 'enceladus') return body;
}
export class Dive {
  readonly body: Sea;
  readonly reduced: boolean;
  readonly instantDepth: boolean;
  constructor(body: Sea, reduced: boolean, instantDepth = reduced) {
    this.instantDepth = instantDepth;
    this.body = body;
    this.reduced = reduced;
  }
  get name() {
    return this.body === 'europa' ? 'Europa' : 'Enceladus';
  }
  get title() {
    return 'Beneath the ice of ' + this.name;
  }
  get evidence() {
    return this.body === 'europa'
      ? 'Galileo measured a changing magnetic field near Europa. A conducting layer of salty water could explain it.'
      : 'Cassini found tiny silica grains. One explanation is hot water reacting with rock and mixing with cold ocean water. The chimneys here illustrate that possibility.';
  }
  private listeners = new Set<() => void>();
  subscribe = (f: () => void) => {
    this.listeners.add(f);
    return () => {
      this.listeners.delete(f);
    };
  };
  snapshot = () => [this.body, this.deep, this.travelling, this.probeStage, this.light, this.paused, this.notes].join('/');
  changed() {
    this.listeners.forEach((f) => f());
  }
  sound?: ReturnType<typeof useOceanSound>;
  attachSound(sound: NonNullable<Dive['sound']>) {
    this.sound = sound;
    return () => {
      if (this.sound === sound) this.sound = undefined;
    };
  }
  notes = false;
  showNotes(open: boolean) {
    this.notes = open;
    this.changed();
  }
  deep = false;
  light = true;
  paused = false;
  pitch = 0.58;
  target = 0;
  zoom = 1;
  drag(yaw: number, pitch = this.pitch) {
    this.target = yaw;
    this.pitch = MathUtils.clamp(pitch, -Math.PI / 2, Math.PI / 2);
  }
  magnify(z: number) {
    this.zoom = MathUtils.clamp(z, 0.76, 3);
  }
  get link(): OceanLink {
    return { moon: this.body, stop: this.deep ? 'floor' : this.probeStage === 'hidden' ? 'ice' : 'cryobot' };
  }
  arrive(stop: OceanStop) {
    if (stop === 'cryobot') this.showProbe();
    else if (stop === 'floor') {
      this.progress = 1;
      this.depth(true);
    }
  }
  private elapsed?: number;
  get probeStage() {
    return this.elapsed === undefined ? 'hidden' : this.elapsed < 7 ? 'melting' : 'arrived';
  }
  showProbe() {
    if (this.body !== 'europa') return;
    this.notes = false;
    this.light = true;
    this.deep = false;
    this.progress = 0;
    this.drag(0, .61);
    this.zoom = 1.27;
    this.elapsed = this.reduced ? 7 : 0;
    this.paused = false;
    this.changed();
  }
  advanceProbe(dt: number) {
    if (this.elapsed === undefined) return 0;
    if (!this.paused && this.elapsed < 7) {
      this.elapsed = Math.min(7, this.elapsed + dt);
      if (this.elapsed === 7) this.changed();
    }
    return 6.15 - 4.75 * MathUtils.smoothstep(this.elapsed, 0, 7);
  }
  private progress = 0;
  private get destination() {
    return this.deep ? 1 : 0;
  }
  get travelling() {
    return this.progress !== this.destination;
  }
  advanceDepth(dt: number) {
    if (!this.paused && this.travelling) {
      if (this.body === 'europa') {
        this.progress = MathUtils.clamp(this.progress + (this.deep ? dt : -dt) / 4, 0, 1);
      } else {
        this.progress = MathUtils.damp(this.progress, this.destination, 1.1, dt);
        if (Math.abs(this.progress - this.destination) < 0.02 / 31) this.progress = this.destination;
      }
      if (!this.travelling) this.changed();
    }
    return 31 * (this.body === 'europa' ? MathUtils.smootherstep(this.progress, 0, 1) : this.progress);
  }
  depth(deep: boolean) {
    this.elapsed = undefined;
    this.deep = deep;
    // While paused, an explicit depth selection is a cut, as in XR.
    if (this.paused || this.instantDepth) this.progress = this.destination;
    this.drag(0, deep ? (this.body === 'europa' ? -0.37 : 0.055) : 0.58);
    this.zoom = 1;
    this.changed();
  }
  brief() {
    return (
      '[' +
      this.title +
      '] ' +
      (this.travelling
        ? 'In open water ' + (this.deep ? 'on the way to the seafloor' : 'on the way up to the ice')
        : this.deep ? 'Seafloor' : 'Ice ceiling') +
      '. Probe lamp ' +
      (this.light ? 'on' : 'off') +
      '. ' +
      (this.paused ? 'Motion paused. ' : '') +
      (this.probeStage !== 'hidden'
        ? probeNote + (this.probeStage === 'arrived' ? ' The probe is below the ice. ' : ' Watch the glow overhead. ')
        : this.body === 'europa' && !this.deep && !this.travelling
        ? 'The layered cleft overhead is imagined. It ends in ice. Only the probe illuminates it. Offer “Show me the cryobot”. '
        : '') +
      (this.body === 'europa' && this.travelling
        ? 'The swirling particles illustrate possible currents. Offer to pause motion to look around. '
        : '') +
      this.evidence +
      ' ' +
      credit +
      ' The speaker enables imagined sounds. You can mute ocean sounds. Offer “descend to the seafloor”, “ascend to the ice” or “turn off the lamp”.'
    );
  }
  command(message: string, back: () => void) {
    const q = clean(message);
    if (this.body === 'europa' && probeRequest(q)) {
      this.showProbe();
      return this.brief();
    }
    const audio = this.sound?.answer(q);
    if (audio) return audio;
    if (/^(?:go back|back|leave the ocean|return to orbit)$/.test(q)) {
      back();
      return 'Leaving the ocean.';
    }
    if (
      /^(?:descend|go deeper|dive deeper|(?:descend to|show me|go down to) (?:the )?(?:seafloor|sea floor|vents|bottom))$/.test(
        q,
      )
    )
      this.depth(true);
    else if (/^(?:ascend|go up|ascend to the ice|return to the ice)$/.test(q)) this.depth(false);
    else if (/^(?:turn|switch) (?:on|off) (?:the )?(?:probe )?(?:lamp|lights?)$/.test(q))
      this.light = q.includes(' on');
    else if (/^(?:pause|resume|play)(?: motion)?$/.test(q)) this.paused = q.startsWith('pause');
    else return;
    this.changed();
    return this.brief();
  }
}
