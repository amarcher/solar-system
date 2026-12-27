import { phaseAt } from './orbitDrag';
import { callistoReading } from './callistoLap';
import { advanceForcing, type IoDrive, type IoForcing } from './ioForcing';
import { TideStereo } from './tideStereo';
import { PortraitGuide } from './portraitGuide';
import { pullNames, pullPairs, type PullPair, type PullStop } from './pullGuide';
import { MoonReading } from './moonReading';
import { MathUtils } from 'three';
import { trueAnomaly } from '../../astronomy/moonOrbitShape';
import { solveElliptic } from '../../astronomy/keplerOrbit';
import { beats, cycleSeconds, sweepDuration, displayEccentricity, laplace, type ResonantMoon } from './resonance';

export const isIoExtreme = (request: unknown): request is 'io-near' | 'io-far' =>
  request === 'io-near' || request === 'io-far';
const requests = [
  'io-near',
  'io-far',
  'alignment',
  'opposite-sides',
  'io-europa',
  'europa-ganymede',
  'replay-alignment',
] as const;
export type AlignmentRequest = (typeof requests)[number];
export function isAlignment(value: unknown): value is AlignmentRequest {
  return requests.some((request) => request === value);
}
export type NamedStop = Exclude<AlignmentRequest, 'alignment' | 'replay-alignment'>;
export function isNamedStop(value: unknown): value is NamedStop {
  return isAlignment(value) && value !== 'alignment' && value !== 'replay-alignment';
}
export function stopScene(stop: NamedStop) {
  return isIoExtreme(stop) ? 'io-flex' : 'resonance';
}
export function openingStop(stop: NamedStop) {
  if (stop === 'opposite-sides') return 'Opening Jupiter with Europa opposite Io and Ganymede. Wait for the held view.';
  return (
    'Opening the illustrated Jupiter system for ' +
    (isIoExtreme(stop)
      ? stop === 'io-near'
        ? 'Io’s closest point'
        : 'Io’s farthest point'
      : stop === 'io-europa'
        ? 'Io and Europa'
        : 'Europa and Ganymede') +
    '. Wait for the held view before describing it.'
  );
}
export function alignmentCommand(text: string): AlignmentRequest | undefined {
  const command = text
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:please )?(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '');
  if (
    /^(?:replay|repeat|play again|show me again) (?:the |that |this |last )?(?:alignment|conjunction)$/.test(
      command,
    )
  )
    return 'replay-alignment';
  const subject = command.replace(
    /^(?:show (?:me|us)|see|pause (?:at|on)|stop (?:at|on)|skip to|go to|watch|freeze (?:at|on)) (?:the )?/,
    '',
  );
  if (/^(?:show (?:me|us)|see|watch) (?:all )?(?:three moons|io europa and ganymede) (?:in a (?:straight )?line|lin(?:e|ing) up)(?: across jupiter)?$/.test(command))
    return 'opposite-sides';
  if (/^(?:show (?:me|us)|see) (io|europa) (?:alone )?on the other side(?: of jupiter)?$/.test(command))
    return command.includes(' io ') ? 'europa-ganymede' : 'opposite-sides';
  if (/^(?:io and europa|europa and io|europa and ganymede|ganymede and europa) on opposite sides(?: of jupiter)?$/.test(subject))
    return 'opposite-sides';
  const extreme = subject.match(
    /^(?:show )?io (?:at |when (?:it is |it's ))?(?:its )?(closest|nearest|farthest|furthest)(?: (?:to|from) jupiter)?$/,
  );
  if (extreme) return ['closest', 'nearest'].includes(extreme[1]) ? 'io-near' : 'io-far';

  if (/^(?:next )?(?:alignment|conjunction)$/.test(subject)) return 'alignment';
  const match = subject
    .replace(/^align /, 'alignment of ')
    .match(
      /^(?:next )?(?:alignment (?:of|between) |conjunction (?:of|between) )?(io|europa|ganymede) (?:and|with) (io|europa|ganymede)(?: (?:line up|lining up|align|alignment|conjunction))?$/,
    );
  if (!match || !/(?:align|conjunction|lin(?:e|ing) up)/.test(subject)) return;
  const names = match.slice(1);
  if (!names.includes('europa')) return;
  if (names.includes('io')) return 'io-europa';
  if (names.includes('ganymede')) return 'europa-ganymede';
}

// In this staged cycle the inner pair meets at 1/4 and 3/4, the
// outer pair at 1/2. At these phases mean and true longitudes agree
// because all participants in the pair are at apsides.
const events = [cycleSeconds / 4, cycleSeconds / 2, (3 * cycleSeconds) / 4];
const wrap = (time: number) => MathUtils.euclideanModulo(time, cycleSeconds);
const pair = (time: number) => (time === events[1] ? 'Europa and Ganymede' : 'Io and Europa');
const nextEvent = (time: number, choices = events) => choices.find((t) => t > time + 1e-6) ?? choices[0];

// Read the same eccentric anomaly as the drawn moons. Mean longitude
// alone can put the apparent separation off by many degrees on the ovals.
function modelLongitude(id: ResonantMoon, time: number, circular: boolean, ioFraction = 1) {
  const longitude = laplace(id, time);
  if (circular) return longitude;
  const e = displayEccentricity(id) * (id === 'io' ? ioFraction : 1);
  return orbitalAngle(id, longitude, e);
}
function orbitalAngle(id: ResonantMoon, longitude: number, e: number) {
  if (!e) return longitude;
  const mean = longitude - beats[id].peri;
  const anomaly = trueAnomaly(solveElliptic(mean, e), e);
  // Keep full revolutions, including when true anomaly crosses ±π.
  return longitude + Math.atan2(Math.sin(anomaly - mean), Math.cos(anomaly - mean));
}

// The inner moon gains monotonically on the outer in this staged 4:2:1
// model. Find the next same or opposite direction, including non-neighbor
// Io–Ganymede passes that don't coincide with either moon's apsides.
export function nextPullPhase(key: PullPair, stop: PullStop, now: number, circular: boolean, ioFraction = 1) {
  const [a, b] = pullPairs[key];
  const gap = (t: number) => modelLongitude(a, t, circular, ioFraction) - modelLongitude(b, t, circular, ioFraction);
  const tau = Math.PI * 2;
  const offset = stop === 'strongest' ? 0 : Math.PI;
  const turns = (gap(now) - offset) / tau;
  if (Math.abs(turns - Math.round(turns)) < 1e-7) return now;
  const target = Math.ceil(turns) * tau + offset;
  let low = now, high = now + cycleSeconds;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (gap(mid) < target) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

export function pausedGeometry(time: number, circular: boolean, ioFraction = 1) {
  const longitude = (id: ResonantMoon) => modelLongitude(id, time, circular, ioFraction);
  const io = longitude('io'),
    europa = longitude('europa'),
    ganymede = longitude('ganymede');
  const gap = (angle: number) => {
    const degrees = MathUtils.radToDeg(Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))));
    return degrees < 1e-5
      ? 'aligned'
      : degrees < 1
        ? 'less than 1° apart'
        : 'about ' + Math.round(degrees) + '° apart';
  };
  const point = Math.cos(io);
  const tide = circular || ioFraction === 0
    ? 'Io stays at a constant distance.'
    : point > 1 - 1e-10
      ? 'Io is closest to Jupiter.'
      : point < -1 + 1e-10
        ? 'Io is farthest from Jupiter.'
        : Math.sin(io) > 0
          ? 'On forward playback Io moves outward and relaxes.'
          : 'On forward playback Io moves inward and stretches.';
  return (
    'Paused model, angles seen from Jupiter’s center. Io and Europa are ' +
    gap(io - europa) +
    '. Europa and Ganymede are ' +
    gap(europa - ganymede) +
    '. ' +
    tide +
    ' Next neighboring pair to line up on forward playback: ' +
    pair(nextEvent(time)) +
    '.'
  );
}
type Cue = { from: number; to: number; elapsed: number; duration: number; rewind: boolean };

export type OrbitPace = 'half-speed' | 'normal-speed' | 'double-speed' | 'moons-slower' | 'moons-faster';
export function isOrbitPace(value: unknown): value is OrbitPace {
  return value === 'half-speed' || value === 'normal-speed' || value === 'double-speed' ||
    value === 'moons-slower' || value === 'moons-faster';
}

export const moonRates = [0.25, 0.5, 1, 2] as const;
export type MoonRate = typeof moonRates[number];
export function oneLapRequest(message: string) {
  return /^(?:hey )?(?:stella,? )?(?:(?:can|could|would) (?:you|we) )?(?:please )?(?:play|watch|show(?: me| us)?|count|replay|repeat) (?:one|a|the|that|this) (?:full )?(?:ganymede |violet )?(?:lap|orbit|cycle)(?: (?:of|for) ganymede)?[.!?]?$/i.test(message.trim());
}

export class ResonanceClock {
  private lap?: { start: number; elapsed: number; light?: boolean; callisto?: boolean };
  comparingCallisto = () => !!this.lap?.callisto;
  stopAtIoReturn(count: number) {
    if (!Number.isInteger(count) || count < 1 || count > beats.io.turns || this.scrubbing) return;
    if (!this.lap) this.playLap();
    this.compareCallisto(true);
    this.selectSweep(count * cycleSeconds / beats.io.turns);
    this.pause(true);
    return 'Paused after ' + count + (count === 1 ? ' Io orbit. ' : ' Io orbits. ') +
      callistoReading(this.lapElapsed);
  }
  compareCallisto(show: boolean) {
    if (!this.lap) return 'Start a counted lap first.';
    this.previewSweep();
    this.lap.callisto = show;
    this.notify();
    return show ? 'The mint arc starts at the hollow marker. Each dot marks one more Io orbit. Drag Callisto to scrub the lap. Its starting direction is illustrative. ' + callistoReading(this.lap.elapsed)
      : 'Hidden the comparison. The count is unchanged.';
  }
  get counting() {
    return this.lap !== undefined;
  }
  completedOrbits(id: ResonantMoon) {
    if (!this.lap) return -1;
    return Math.floor((this.lap.elapsed + 1e-8) * beats[id].turns / cycleSeconds);
  }
  // Elapsed mean orbital period, independent of how fast an eccentric
  // orbit sweeps out the current angle. Use the same wrap tolerance as the tally.
  orbitProgress(id: ResonantMoon) {
    if (!this.lap) return 0;
    return Math.max(0, this.lap.elapsed * beats[id].turns / cycleSeconds - this.completedOrbits(id));
  }
  // Count events in (start, start + elapsed], including a return to
  // an exact starting conjunction only at the end of the cycle.
  private meetingTime(phase: number) {
    const offset = phase - this.lap!.start;
    return offset <= 1e-8 ? offset + cycleSeconds : offset;
  }
  conjunctions(inner: 'io' | 'europa') {
    if (!this.lap) return 0;
    const end = this.lap.elapsed + 1e-8;
    if (inner === 'europa') return Number(this.meetingTime(events[1]) <= end);
    return Number(this.meetingTime(events[0]) <= end) + Number(this.meetingTime(events[2]) <= end);
  }
  private onMeeting?: (pair: PullPair) => void;
  // An explicit return to a mark retargets an open gravity guide. Ordinary
  // playback, dragging, and restoring a saved comparison leave it alone.
  followMeetings(select: (pair: PullPair) => void) {
    this.onMeeting = select;
    return () => { this.onMeeting = undefined; };
  }
  revisit(inner: 'io' | 'europa', first = false) {
    if (!this.lap || this.dragging) return;
    const count = this.conjunctions(inner);
    if (!count) return;
    let phase = events[1];
    if (inner === 'io') {
      const early = this.meetingTime(events[0]) < this.meetingTime(events[2]) ? 0 : 2;
      phase = events[first || count === 1 ? early : 2 - early];
    }
    this.lap.elapsed = Math.min(this.meetingTime(phase), cycleSeconds);
    this.current = phase;
    this.onMeeting?.(inner === 'io' ? 'io-europa' : 'europa-ganymede');
    this.pause(true);
    return 'Held at the recorded ' + pair(phase) + ' conjunction. ' +
      (this.lap.elapsed === cycleSeconds ? 'Lap complete.' : 'Resume to finish the same lap.');
  }
  lapReading(question: string) {
    const text = question.toLowerCase().replace(/[.!?,]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:hey )?stella /, '');
    if (/^(?:what about callisto|(?:is|why isn['’]t) callisto (?:also )?(?:in|part of) (?:this |the )?(?:resonance|rhythm|pattern)|how (?:far|much of (?:an? )?(?:lap|orbit)) (?:has |did )?callisto (?:go|gone|travel|traveled|move|moved|complete|completed)(?: so far)?)$/.test(text))
      return callistoReading(this.lapElapsed);
    if (/^what (?:do|are) (?:those|the|these) (?:little |small )?(?:dots|circles) (?:under|below|beneath) (?:the |each )?moons?(?: for| mean| show)?$/.test(text) && this.lap)
      return 'Each solid dot counts one complete orbit since we started counting. The bright rim shows how much of the next orbital period has passed. Compare gold Io with blue Europa and violet Ganymede.';
    const progress = /^how (?:far (?:(?:along|around) (?:has|is)|has) (io|europa|ganymede)(?: gone| traveled| moved)?|much of (?:an? |this |the )?(?:orbit|lap) has (io|europa|ganymede) (?:completed|finished))(?: so far)?$/.exec(text);
    if (progress) {
      if (!this.lap) return 'No orbit count is running. Offer “play one lap” to start counting from here.';
      const id = (progress[1] ?? progress[2]) as ResonantMoon;
      const name = { io: 'Io', europa: 'Europa', ganymede: 'Ganymede' }[id];
      const whole = this.completedOrbits(id);
      const part = this.orbitProgress(id);
      const amount = part < .005 ? 'less than 1%' : part > .995 ? 'over 99%' : 'about ' + Math.min(99, Math.round(part * 100)) + '%';
      return name + ' has completed ' + whole + (whole === 1 ? ' orbit' : ' orbits') + ' since the count began.' +
        (part > 1e-8 ? ' The bright rim shows ' + amount + ' of the next orbital period has elapsed. This fraction measures elapsed time. Speed can vary along the orbit.' : '');
    }
    const questionText = text.replace(/’/g, "'");
    if (
      /^what (?:is|does) (?:that|the) dashed line(?: mean| show)?$/.test(text) ||
      /^(?:do|can|will) (?:all three(?: moons)?|they all|io europa and ganymede) (?:ever )?(?:line up|align)(?: on the same side(?: of jupiter)?)?$/.test(text) ||
      /^why (?:can't|don't) (?:they|all three(?: moons)?) (?:all )?line up(?: on the same side)?$/.test(questionText)
    )
      return 'They can form a straight line across Jupiter. In the orbital overview the dashed line marks that split. ' +
        'Their 4:2:1 rhythm and the timing of their orbits keep all three from lining up on the same side. ' +
        'When Europa and Ganymede meet, Io is across Jupiter. The model makes this exact. Offer “Show me Io on the other side”.';
    const revisit = text.match(/^(?:take (?:me|us) back to|go back to|revisit|show (?:me|us)) (?:the )?(first|last|latest|previous) (io and europa|europa and ganymede) (?:alignment|conjunction|meeting)$/);
    if (revisit) {
      if (this.dragging) return 'Release the moon before revisiting a conjunction.';
      return this.revisit(revisit[2] === 'io and europa' ? 'io' : 'europa', revisit[1] === 'first')
        ?? 'No such conjunction has been recorded yet in this lap.';
    }
    if (/^(?:how many (?:alignments|conjunctions)|how many times (?:did|have) (?:they|the moons|io and europa|europa and ganymede) (?:line up|lined up|align|aligned)|what (?:are|do) (?:those|the) gold (?:marks|diamonds)(?: mean| show)?)(?: so far| this lap)?$/.test(text)) {
      if (!this.lap) return 'No orbit count is running. Offer “play one lap” to count neighboring conjunctions.';
      return 'Each gold diamond in the overview records a time two neighboring moons lined up on the same side of Jupiter. Neighboring conjunctions in the counted interval. Io and Europa ' + this.conjunctions('io') +
        ', Europa and Ganymede ' + this.conjunctions('europa') +
        '. In one full Ganymede lap, the inner pair lines up twice in the same direction from Jupiter. The outer pair lines up once on the opposite side. This exact repetition is part of the idealized model.';
    }
    if (!/^(?:(?:hey )?stella,? )?how many (?:laps|orbits|revolutions)(?: (?:have|has) (?:they|the moons|io|europa|ganymede) (?:done|made|completed))?(?: so far| now)?[.!?]?$/i.test(question.trim())) return;
    if (!this.lap) return 'No orbit count is running. Offer “play one lap” to start counting from here.';
    return 'Completed orbits since the count began, at the moment you asked. ' +
      'Io ' + this.completedOrbits('io') + ', Europa ' + this.completedOrbits('europa') +
      ', Ganymede ' + this.completedOrbits('ganymede') + '.';
  }
  // Only a settled conjunction supplies an implicit subject. During free
  // playback a nearby moon can cross the marker between words.
  get heldPair(): PullPair | undefined {
    if (!this.held || this.dragging || !events.includes(this.current)) return;
    return this.current === events[1] ? 'europa-ganymede' : 'io-europa';
  }
  // Coarse milestones for guides. Sampling never schedules a second clock.
  lapStage = () => {
    if (!this.lap) return;
    if (this.dragging) return 'scrubbing';
    if (this.lap.elapsed === cycleSeconds) return 'complete';
    if (this.heldPair) return this.heldPair;
    return this.lap.elapsed >= cycleSeconds / 2 ? 'second' : 'first';
  };
  get lightingTracks() {
    return !!this.lap?.light;
  }
  get lapElapsed() {
    return this.lap?.elapsed;
  }
  // Elapsed time distinguishes the two ends of a counted lap even
  // though the moons have identical longitudes at both ends.
  get portraitTime() {
    return this.lapElapsed ?? this.current;
  }
  restoreSnapshot(phase: number, elapsed: number | undefined, rate: MoonRate, callisto = false) {
    this.rate = rate;
    this.current = phase;
    this.lap = elapsed === undefined ? undefined : { start: wrap(phase - elapsed), elapsed, callisto };
    this.pause(true);
  }
  restoreLap(phase: number, elapsed: number) {
    this.restoreSnapshot(phase, elapsed, this.rate);
  }
  sweepPreview = -1;
  callistoPreview = -1;
  previewSweep(fraction = -1, callistoTime = -1) {
    this.callistoPreview = callistoTime;
    this.sweepPreview = fraction;
  }
  selectSweep(time: number) {
    this.previewSweep();
    if (this.scrubbing || !Number.isFinite(time)) return;
    this.scrubPortrait(time);
    this.endScrub();
  }
  // Map a nearby phase back onto the counted timeline. A moon may
  // cross longitude zero without starting a fresh count.
  private draggedSeconds = 0;
  scrubPhase(phase: number) {
    const delta = phase - this.current;
    if (!this.lap) {
      this.draggedSeconds += delta;
      return this.scrub(phase, true);
    }
    const elapsed = this.lap.elapsed;
    this.scrubPortrait(elapsed + delta);
    this.draggedSeconds += this.lap.elapsed - elapsed;
  }
  // Signed angle traveled since grabbing the map. Use the same changing
  // eccentricity as the cutaway. A filled track means one orbit or more.
  mapSweep(id: ResonantMoon) {
    if (Math.abs(this.draggedSeconds) < 1e-7) return 0;
    const e = this.figures[id].eccentricity;
    const start = laplace(id, this.current - this.draggedSeconds);
    const end = laplace(id, this.current);
    return MathUtils.clamp(orbitalAngle(id, end, e) - orbitalAngle(id, start, e), -2*Math.PI, 2*Math.PI);
  }
  turning?: ResonantMoon;
  turnPortrait(id: ResonantMoon, delta: number) {
    // Input may update several times between rendered frames. Invert
    // the current true longitude, not the last drawn dot position.
    const e = this.figures[id].eccentricity;
    const angle = orbitalAngle(id, laplace(id, this.current), e);
    this.turning = id;
    this.scrubPhase(phaseAt(id, this.current, angle + delta, e));
  }
  scrubPortrait(time: number) {
    if (!this.lap) return this.scrub(time, true);
    const lap = this.lap;
    lap.elapsed = MathUtils.clamp(time, 0, cycleSeconds);
    this.current = lap.elapsed === cycleSeconds ? lap.start : wrap(lap.start + lap.elapsed);
    this.beginScrub();
  }
  // Normalize against each illustrated globe's own range. The cue is
  // driven by the drawn shape, so pausing and rewinding need no second timer.
  stretchLight(id: ResonantMoon) {
    if (!this.lap?.light) return 0;
    const relative = (this.figures[id].stretch - 1) / beats[id].bulge;
    return MathUtils.smoothstep(relative, .1, 1);
  }
  playLap(request = '', light = false) {
    const callisto = this.comparingCallisto();
    if (this.lap && /\b(?:replay|repeat)\b/i.test(request)) {
      this.current = this.lap.start;
      light ||= !!this.lap.light;
    }
    this.release();
    this.portraits.clear();
    this.lap = { start: this.current, elapsed: 0, light, callisto };
    this.notify();
    return this.snapshot() + (light ? ' Each track brightens as its own moon widens. Compare the timing, not the brightness between moons. Circular orbits give steady light. This is a shape guide, not a heat measurement.' : '');
  }
  clearLap() {
    if (!this.lap) return;
    this.lap = undefined;
    this.notify();
  }

  ioForcing?: IoForcing;
  ioDrive = () => this.ioForcing?.driven ?? true;
  setForcing(driven: IoDrive, fraction = this.ioForcing?.fraction ?? 1) {
    this.ioForcing = { driven, fraction: driven === 'half' ? 0.5 : fraction };
    this.notify();
  }
  resetForcing() {
    if (!this.ioForcing) return;
    this.ioForcing = undefined;
    this.notify();
  }
  private rate: MoonRate;
  constructor(rate: MoonRate = 1) {
    this.rate = rate;
  }
  // Preserve even an in-progress approach when Back returns from a flight.
  // The cue's elapsed time changes in place, so capture it by value.
  checkpoint() {
    const { current, rate, manual, target, extreme, cue, pullStop } = this;
    const count = this.lap && { ...this.lap };
    const approach = cue && { ...cue };
    return () => {
      this.lap = count && { ...count };
      this.current = current;
      this.rate = rate;
      this.manual = manual;
      this.target = target;
      this.extreme = extreme;
      this.pullStop = pullStop;
      this.cue = approach && { ...approach };
      this.notify();
    };
  }
  pace = () => this.rate;
  setPace(action: OrbitPace | 'slower' | 'faster') {
    const index = moonRates.indexOf(this.rate);
    const slower = moonRates[index - 1] ?? this.rate;
    const faster = moonRates[index + 1] ?? this.rate;
    const next = ({
      'half-speed': 0.5,
      'normal-speed': 1,
      'double-speed': 2,
      'moons-slower': slower,
      'moons-faster': faster,
      slower,
      faster,
    } as const)[action];
    if (this.rate !== next) {
      this.rate = next;
      this.notify();
    }
    return this.paceBrief();
  }
  paceBrief() {
    return 'Moon playback speed set to ' + this.rate + '×. ' +
      'Speed changes preserve a pause. Offer “slow down” or “normal speed”. For a live reading, invite “Which moons are lining up?” or “Is Io stretching?” Use the latest reading as a snapshot of the illustration.';
  }
  readonly stereo = new TideStereo();
  readonly portraits = new PortraitGuide();
  readonly figures = {
    io: {angle: 0, stretch: 1, eccentricity: 0},
    europa: {angle: 0, stretch: 1, eccentricity: 0},
    ganymede: {angle: 0, stretch: 1, eccentricity: 0},
  };
  private reading = new MoonReading();
  private inset?: ResonanceClock['drawMoon'];
  drawMoon(id: ResonantMoon, x: number, z: number, e: number, stretch: number) {
    this.figures[id].eccentricity = e;
    this.figures[id].stretch = stretch;
    this.figures[id].angle = Math.atan2(-z,x);
    this.reading.record(id, x, z, e, this.current);
    this.inset?.(id, x, z, e, stretch);
  }
  observeMoons(draw: ResonanceClock['drawMoon']) {
    this.inset = draw;
    return () => {
      if (this.inset === draw) this.inset = undefined;
    };
  }
  answer(message: string, focus?: string, paused = false, viewpoint: 'orbit' | 'surface' = 'orbit', shown?: PullPair) {
    if (viewpoint === 'orbit' && focus === 'jupiter') {
      const q = message.trim().toLowerCase().replace(/[.!?]+$/, '').replace(/^stella,? /, '');
      if (/^what (?:are|do) (?:the|those|these) (?:bright |colored |glowing )?(?:trails|arcs)(?: mean| show)?$/.test(q))
        return 'Each bright trail spans the same time, one eighth of Ganymede’s orbit. Io completes half an orbital period in that time. Point at a trail to match moments across the three orbits, or ask “go back half a trail”.';
      if (/^(?:(?:can|could) (?:you|we) )?(?:go back half (?:a|an) (?:trail|arc)|show (?:me|us) where they were halfway (?:back|along the trails))$/.test(q)) {
        if (this.dragging) return 'Release the moon first.';
        if (this.lap && this.lap.elapsed < sweepDuration/2) return 'That would be before the count began. Let the moons move a little farther first.';
        this.selectSweep(this.portraitTime - sweepDuration/2);
        return 'Moved all three moons back by one sixteenth of Ganymede’s orbit.' +
          (paused || this.held ? ' The view remains paused.' : ' The moons keep moving.');
      }
    }
    const motion = this.dragging ? 'being dragged' : paused || this.held ? 'paused'
      : this.cue?.rewind ? 'in rewind' : 'forward';
    const event = nextEvent(this.current);
    const seconds = wrap(event - this.current) / this.rate;
    const wait = seconds < 1 ? 'less than a second' : seconds < 1.5 ? 'about a second' : 'about ' + Math.round(seconds) + ' seconds';
    const next = 'At the moment you asked, ' + pair(event) +
      ' were next among the neighboring pairs on forward playback.' +
      (this.cue || this.dragging ? '' : ' At the selected speed that takes ' + wait +
        (motion === 'paused' ? ' after you resume.' : ' in this model.'));
    const meeting = viewpoint === 'orbit' && focus === 'jupiter' ? this.heldPair : undefined;
    return this.reading.answer(message, focus, this.current, motion, next, viewpoint, shown, meeting, !!this.ioForcing);
  }
  current = 0;
  private cue?: Cue;
  private target?: number;
  private extreme?: 'io-near' | 'io-far';
  private pullStop?: {
    key: PullPair;
    quantity: 'pull' | 'tide';
    stop: PullStop;
    origin?: { phase: number; restore: () => void };
  };
  get returnPair() {
    return this.pullStop?.origin && this.pullStop.key;
  }
  get directTideStage() {
    if (this.pullStop?.quantity !== 'tide' || this.pullStop.key !== 'io-europa') return;
    return this.held ? this.pullStop.stop : 'approaching';
  }
  finishTideApproach() {
    if (this.directTideStage !== 'approaching' || this.target === undefined) return false;
    this.current = this.target;
    this.cue = undefined;
    this.notify();
    return true;
  }
  // Changing the arrows invalidates the label, not the held phase.
  keepTidePair(key?: PullPair) {
    if (this.pullStop?.quantity === 'tide' && this.pullStop.key !== key) this.clearPullStop();
  }
  clearPullStop() {
    if (!this.pullStop) return;
    if (this.held) this.pause(true);
    else this.release();
  }
  seekPull(key: PullPair, stop: PullStop, circular: boolean, instant: boolean, quantity: 'pull' | 'tide' = 'pull') {
    // Io meets Europa twice per lap. Seeking the next conjunction would
    // flip Ganymede to the other side and discard a counted lap.
    const saved = quantity === 'pull' && this.returnPair === key ? this.pullStop?.origin : undefined;
    const returning = stop === 'strongest' ? saved : undefined;
    const aligned = this.heldPair === key || (this.held && this.pullStop?.key === key &&
      this.pullStop.quantity === 'pull' && this.pullStop.stop === 'strongest');
    if (aligned && this.lap && quantity === 'pull' && stop === 'strongest') return this.snapshot();
    const origin = saved ?? (aligned && quantity === 'pull' && stop === 'weakest'
      ? { phase: this.current, restore: this.checkpoint() } : undefined);
    if (returning && (instant || this.current === returning.phase)) {
      returning.restore();
      return this.snapshot();
    }
    this.lap = undefined;
    const end = returning
      ? this.current - wrap(this.current - returning.phase)
      : nextPullPhase(key, stop, this.current, circular, this.ioForcing?.fraction);
    this.manual = false;
    this.extreme = undefined;
    this.pullStop = { key, quantity, stop, origin };
    this.target = wrap(end);
    if (instant || end === this.current) {
      this.current = this.target;
      this.cue = undefined;
    } else {
      this.cue = {
        from: this.current, to: end, elapsed: 0, rewind: false,
        duration: MathUtils.clamp(Math.abs(end - this.current) * .55, 1.4, 7),
      };
    }
    this.notify();
    return this.snapshot();
  }
  get opposite() {
    return this.target === 0 && !this.extreme && !this.pullStop;
  }
  get ioExtreme() {
    return this.extreme;
  }
  private listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  // A fresh view starts half an Io lap before the event. Give the
  // camera time to settle before the final approach, including in XR.
  stage(stop: NamedStop, instant: boolean) {
    const halfLap = cycleSeconds / (2 * beats.io.turns);
    // Approach phase zero from the end of the same cycle.
    const target = {
      'opposite-sides': cycleSeconds,
      'europa-ganymede': events[1],
      'io-europa': events[0],
      'io-far': halfLap,
      'io-near': events[0],
    }[stop];
    this.current = target - halfLap;
    const status = this.seek(stop, instant);
    if (this.cue) this.cue.duration = 5;
    return status;
  }
  restore(phase: number, ioFlex: boolean) {
    this.current = wrap(phase);
    const halfLap = cycleSeconds / (2 * beats.io.turns);
    if (ioFlex && this.current % halfLap === 0) {
      this.seek(this.current % (halfLap * 2) === 0 ? 'io-near' : 'io-far', true);
    } else if (!ioFlex && this.current === 0) {
      this.seek('opposite-sides', true);
    } else if (!ioFlex && events.includes(this.current)) {
      this.seek('replay-alignment', true);
    }
  }
  pause(clearStop = false) {
    if (this.held && !clearStop) return;
    this.manual = true;
    this.pullStop = undefined;
    this.target = this.extreme = this.cue = undefined;
    this.notify();
  }
  private manual = false;
  get held() {
    return this.manual || (this.target !== undefined && !this.cue);
  }
  snapshot = () =>
    this.lap?.elapsed === cycleSeconds
      ? 'One Ganymede lap complete. Held at the starting position. Io completed four orbits, Europa two and Ganymede one.'
      : this.lap && !this.manual
      ? 'Counting one Ganymede lap. The model will pause when Ganymede returns to its starting point.'
      : this.manual
      ? 'Moon orbits paused.' + (this.heldPair ? ' Held at the ' + pullNames(this.heldPair) + ' conjunction.' : '')
      : this.target === undefined
        ? ''
        : (this.held ? 'Held at ' : 'Approaching ') +
          (this.pullStop
            ? this.pullStop.stop + ' modeled ' + this.pullStop.quantity + ' between ' + pullNames(this.pullStop.key) + '.' +
              (this.returnPair && this.pullStop.stop === 'weakest' ? ' Say “go back to that alignment” to restore the same view and any lap count.' : '')
            : (this.extreme
            ? this.extreme === 'io-near'
              ? 'Io’s closest point to Jupiter.'
              : 'Io’s farthest point from Jupiter.'
            : this.opposite ? 'Europa opposite Io and Ganymede.' : pair(this.target) + ' conjunction.'));
  private notify() {
    this.listeners.forEach((fn) => fn());
  }
  release() {
    if (this.lap?.elapsed === cycleSeconds) this.lap = undefined;
    if (this.target === undefined && !this.manual) return;
    this.manual = false;
    this.pullStop = undefined;
    this.extreme = undefined;
    this.target = undefined;
    this.cue = undefined;
    this.notify();
  }
  seek(request: AlignmentRequest, instant = false) {
    this.lap = undefined;
    this.manual = false;
    const replay = request === 'replay-alignment';
    // A repeated request during a seek must not send the system
    // backwards through an entire cycle to reach a still-future cue.
    if (replay && this.cue && !this.extreme && !instant) return this.snapshot();
    const candidates = events.filter((t) =>
      request === 'io-europa' ? t !== events[1] : request === 'europa-ganymede' ? t === events[1] : true,
    );
    const next = nextEvent(this.current, candidates);
    const previous = events.filter((t) => t <= this.current + 1e-6).at(-1) ?? events[2];
    const lastPair = this.extreme || this.opposite || this.pullStop ? undefined : this.target;
    this.pullStop = undefined;
    this.extreme = isIoExtreme(request) ? request : undefined;
    if (this.extreme) {
      // Io makes four revolutions per cycle. Its mean anomaly is zero
      // at periapsis and pi at apoapsis, even in the exaggerated model.
      const period = cycleSeconds / beats.io.turns;
      const offset = this.extreme === 'io-near' ? 0 : period / 2;
      this.target = wrap(offset + period * Math.ceil((this.current - offset - 1e-6) / period));
    } else if (request === 'opposite-sides') this.target = 0;
    else this.target = replay ? (lastPair ?? previous) : next;
    const delta = wrap(this.target - this.current);
    if (instant || ((this.extreme || this.opposite) && Math.min(delta, cycleSeconds - delta) < 1e-6)) {
      this.current = this.target;
      this.cue = undefined;
    } else if (replay) {
      const distance = wrap(this.current - this.target) + 1.6;
      this.cue = {
        from: this.current,
        to: this.current - distance,
        elapsed: 0,
        duration: Math.max(1.25, distance * 0.5),
        rewind: true,
      };
    } else {
      this.cue = {
        from: this.current,
        to: this.current + delta,
        elapsed: 0,
        duration: MathUtils.clamp(delta * 0.55, 1.4, 6),
        rewind: false,
      };
    }
    this.notify();
    return this.snapshot();
  }
  // Only publish the beginning and end of a gesture to the guide.
  private drop = 0;
  gesture = () => this.drop;
  private dragging = false;
  get scrubbing() {
    return this.dragging;
  }
  scrub(time: number, keepHold = false) {
    this.clearLap();
    if (keepHold && this.held) {
      if (!this.manual) {
        this.manual = true;
        this.pullStop = undefined;
        this.target = this.extreme = undefined;
        this.notify();
      }
    } else this.release();
    this.current = wrap(time);
    this.beginScrub();
  }
  private beginScrub() {
    if (!this.dragging) {
      this.dragging = true;
      this.drop++;
      this.notify();
    }
  }
  endScrub() {
    if (!this.dragging) return;
    if (this.lap?.elapsed === cycleSeconds) this.manual = true;
    this.dragging = false;
    this.draggedSeconds = 0;
    this.turning = undefined;
    this.drop++;
    this.notify();
  }
  // Separate from manual alignment stops. A playback pause must preserve
  // any pending cue, lap and return point for Resume.
  private playbackPaused = false;
  setPlaybackPaused(paused: boolean) {
    this.playbackPaused = paused;
  }
  advance(delta: number) {
    if (this.playbackPaused || this.dragging || this.manual) return;
    const dt = Math.min(0.1, delta) * this.rate;
    // A seek or hand scrub changes the viewing phase only. Age the
    // experiment during playback, including across the phase wrap.
    if (this.ioForcing && this.target === undefined) {
      advanceForcing(this.ioForcing, this.lap ? Math.min(dt, cycleSeconds - this.lap.elapsed) : dt);
    }
    if (this.lap) {
      const lap = this.lap;
      const beforeHalf = lap.elapsed < cycleSeconds / 2;
      lap.elapsed += dt;
      if (lap.elapsed >= cycleSeconds - 1e-8) {
        lap.elapsed = cycleSeconds;
        this.current = lap.start;
        this.manual = true;
        this.notify();
      } else {
        this.current = wrap(lap.start + lap.elapsed);
        if (beforeHalf && lap.elapsed >= cycleSeconds / 2) this.notify();
      }
      return;
    }
    if (this.target === undefined) {
      this.current = wrap(this.current + dt);
      return;
    }
    const c = this.cue;
    if (!c) return;
    c.elapsed += dt;
    const t = Math.min(1, c.elapsed / c.duration);
    this.current = wrap(MathUtils.lerp(c.from, c.to, MathUtils.smoothstep(t, 0, 1)));
    if (t < 1) return;
    if (c.rewind) {
      this.cue = { from: c.to, to: c.to + 1.6, elapsed: 0, duration: 3.2, rewind: false };
      return;
    }
    if (this.pullStop?.origin && this.pullStop.stop === 'strongest') {
      this.pullStop.origin.restore();
      return;
    }
    this.current = this.target;
    this.cue = undefined;
    this.notify();
  }
}

export function alignmentBrief(status: string) {
  if (status.startsWith('Counting one Ganymede lap') || status.startsWith('One Ganymede lap complete'))
    return status + ' Offer “How many alignments so far?” or “replay this lap”.';
  if (status === 'Moon orbits paused.') return status + ' Offer resume or the next alignment.';
  if (!status) return 'Offer “show me the next alignment” to slow into a conjunction and hold it.';
  if (status.includes('modeled tide between')) return status + (status.startsWith('Held')
    ? ' This stop compares the direct moon-to-moon tide at fixed mean radii. Jupiter still drives the illustrated bulge.'
    : ' Wait for the stop before comparing the tides.');
  if (status.includes('modeled pull between')) return status + (status.startsWith('Held')
    ? ' This compares attraction at fixed mean orbital radii. Ask how hard the pair is pulling. Jupiter drives the tidal flexing.'
    : ' Wait for the stop before comparing the forces.');
  if (status.includes('Europa opposite')) return status + (status.startsWith('Held')
    ? ' Jupiter is between Europa and the other two. All three form a line across Jupiter. Their Laplace resonance prevents a triple conjunction on the same side. Offer “Show me Io on the other side”. Gravity still acts. Ask “How hard are Io and Europa pulling on each other?” then offer “align Io and Europa” and compare again.'
    : ' Wait for the stop before comparing the pulls.');
  if (status.includes('Io’s ')) {
    if (status.startsWith('Approaching')) return status + ' Wait for the stop before describing the shape.';
    return (
      status +
      (status.includes('closest')
        ? ' The illustrated tide is strongest here. Offer “show Io at its farthest”.'
        : ' The illustrated tide is weakest here. Offer “show Io at its closest”.') +
      ' The deformation is exaggerated. Eruptions are not synchronized to this stop.'
    );
  }
  if (status.startsWith('Held at Europa and Ganymede conjunction.'))
    return status + ' Europa and Ganymede lie in one direction. Io is across Jupiter in this model. In the unobstructed overview the solid gold link marks the pair and the dashed extension points to Io. Offer “Show me Europa on the other side”.';
  if (status.startsWith('Approaching'))
    return status + ' Wait for confirmation before explaining the alignment.';
  return (
    status +
    ' These two moons lie along the same direction from Jupiter. The third is elsewhere. The link marks geometry. Gravity acts throughout the orbit. Offer “show me ' +
    (status.includes('Europa and Ganymede') ? 'Europa and Ganymede' : 'Io and Europa') +
    ' on opposite sides” to compare. Offer “replay that alignment”, “next alignment” or “resume”.'
  );
}
