import { expect, it } from 'vitest';
import { alignmentBrief, oneLapRequest, pausedGeometry, ResonanceClock } from './alignment';
import { guideRequest } from '../../voice/guideRequests';
import { laplace } from './resonance';

it('stops late canvas ticks without cancelling an alignment or a lap', () => {
  const clock = new ResonanceClock();
  clock.seek('alignment');
  clock.advance(0.1);
  const moving = clock.current;
  clock.setPlaybackPaused(true);
  clock.advance(0.05);
  expect(clock.current).toBe(moving);
  clock.setPlaybackPaused(false);
  for (let i = 0; i < 500; i++) clock.advance(1 / 60);
  expect(clock.held).toBe(true);
  expect(clock.current).toBe(8);
  clock.playLap();
  clock.advance(0.1);
  clock.setPlaybackPaused(true);
  clock.advance(0.1);
  expect(clock.lapElapsed).toBeCloseTo(0.1);
  clock.setPlaybackPaused(false);
  clock.advance(0.1);
  expect(clock.lapElapsed).toBeCloseTo(0.2);
});

it('holds the correct pair on both sides of the cycle boundary and releases cleanly', () => {
  const clock = new ResonanceClock();
  for (const target of [8, 16, 24, 8]) {
    clock.seek('alignment');
    for (let i = 0; i < 500; i++) clock.advance(1 / 60);
    expect(clock.held).toBe(true);
    expect(clock.current).toBe(target);
    const inner = target === 16 ? 'europa' : 'io';
    const outer = target === 16 ? 'ganymede' : 'europa';
    expect(Math.cos(laplace(inner, target) - laplace(outer, target))).toBeCloseTo(1, 9);
    clock.release();
    clock.advance(0.05);
    expect(clock.current).toBeCloseTo(target + 0.05);
  }
});
it('replays only the lead-in, even when asked twice, and supports instant navigation', () => {
  const clock = new ResonanceClock();
  expect(clock.seek('europa-ganymede', true)).toContain('Held at Europa and Ganymede');
  expect(clock.current).toBe(16);
  clock.seek('replay-alignment');
  for (let i = 0; i < 100; i++) {
    if (i === 10) clock.seek('replay-alignment');
    clock.advance(0.05);
    expect(clock.current).toBeGreaterThan(14.39);
    expect(clock.current).toBeLessThanOrEqual(16);
  }
  expect(clock.held).toBe(true);
  expect(clock.seek('io-europa', true)).toContain('Held at Io and Europa');
  expect(clock.current).toBe(24);
});
it('separates explicit alignment requests from astronomy questions and ordinary navigation', () => {
  expect(guideRequest('Can you show me Io and Europa lining up?', true)).toBe('io-europa');
  expect(guideRequest('Pause at the next conjunction', true)).toBe('alignment');
  expect(guideRequest('Show me the alignment of Europa and Ganymede', true)).toBe('europa-ganymede');
  expect(guideRequest('Replay that alignment', true)).toBe('replay-alignment');
  for (const phrase of [
    'Do Io and Europa line up?',
    'Never show me that alignment',
    'Show me Europa',
    'Next news',
    'Show me the alignment in 2027',
  ]) {
    expect(guideRequest(phrase, true)).toBeUndefined();
  }
});

it('distinguishes an Io distance stop from a conjunction, even at the same time', () => {
  const clock = new ResonanceClock();
  clock.current = 29;
  for (const [request, expected] of [
    ['io-near', 0],
    ['io-far', 4],
    ['io-near', 8],
  ] as const) {
    clock.seek(request);
    for (let i = 0; i < 100; i++) clock.advance(0.1);
    expect(clock.held).toBe(true);
    expect(clock.current).toBe(expected);
    expect(clock.snapshot()).toContain(request === 'io-near' ? 'closest' : 'farthest');
    expect(clock.snapshot()).not.toContain('conjunction');
    expect(Math.cos(laplace('io', clock.current))).toBeCloseTo(request === 'io-near' ? 1 : -1, 9);
  }
  clock.seek('io-far', true);
  expect(clock.current).toBe(12);
  clock.seek('replay-alignment', true);
  expect(clock.current).toBe(8);
  expect(clock.ioExtreme).toBeUndefined();
  expect(clock.snapshot()).toContain('Io and Europa conjunction');
});

it('routes explicit requests for flexing and stops without moving on questions', () => {
  expect(guideRequest('Stella, can you show us why Io has volcanoes?', false)).toBe('io-flex');
  expect(guideRequest('Show me how Jupiter stretches Io', true)).toBe('io-flex');
  expect(guideRequest('Show Io at its closest', true)).toBe('io-near');
  expect(guideRequest('Show me Io when it’s farthest from Jupiter', true)).toBe('io-far');
  for (const text of [
    'Why does Io have volcanoes?',
    'When is Io closest to Jupiter?',
    'Never show me Io flexing',
    'Show me Io at its closest in 2030',
  ])
    expect(guideRequest(text, true)).toBeUndefined();
});

it('scrubs backward through the cycle boundary, superseding an automatic approach', () => {
  const clock = new ResonanceClock();
  clock.seek('alignment');
  clock.scrub(-0.5);
  clock.advance(0.1);
  expect(clock.current).toBe(31.5);
  expect(clock.snapshot()).toBe('');
  clock.endScrub();
  clock.advance(0.1);
  expect(clock.current).toBeCloseTo(31.6);
});

it('preserves an XR hold after a drag without reporting the old alignment', () => {
  const clock = new ResonanceClock();
  clock.seek('io-europa', true);
  clock.scrub(9, true);
  clock.scrub(10, true);
  clock.endScrub();
  clock.advance(.1);
  expect(clock.current).toBe(10);
  expect(clock.held).toBe(true);
  expect(clock.snapshot()).toBe('Moon orbits paused.');
  clock.seek('alignment', true);
  expect(clock.snapshot()).toContain('Europa and Ganymede');
  clock.scrub(17, true);
  clock.endScrub();
  clock.release();
  clock.advance(.1);
  expect(clock.current).toBeCloseTo(17.1);
});

it('reads actual directions on eccentric tracks and identifies the next neighboring conjunction', () => {
  expect(pausedGeometry(8, false)).toContain('Europa and Ganymede are about 93° apart');
  expect(pausedGeometry(8, true)).toContain('Europa and Ganymede are about 90° apart');
  expect(pausedGeometry(8, true)).not.toContain('closest');
  expect(pausedGeometry(7.999, true)).toContain('less than 1° apart');
  expect(pausedGeometry(2, false)).toContain('moves outward');
  expect(pausedGeometry(6, false)).toContain('moves inward');
  for (const time of [0, 7.7, 8, 8.01, 16, 24, 30.5]) {
    const clock = new ResonanceClock();
    clock.current = time;
    const next = clock.seek('alignment', true);
    const name = next.slice('Held at '.length, -' conjunction.'.length);
    expect(pausedGeometry(time, false)).toContain('forward playback: ' + name);
  }
});

it('restores the correct stop for a shared instant common to an alignment and a tidal extreme', () => {
  for (const flex of [false, true]) {
    const clock = new ResonanceClock();
    clock.restore(8, flex);
    expect(clock.snapshot()).toContain(flex ? 'closest' : 'Io and Europa');
    clock.release();
    clock.restore(8.1, flex);
    expect(clock.held).toBe(false);
  }
});

it('lets a headset visitor freeze a moving scene and resume from the same phase', () => {
  expect(guideRequest('Stella, freeze there', true)).toBe('pause');
  expect(guideRequest('Resume the moons', true)).toBe('play');
  expect(guideRequest('Do the moons freeze here?', true)).toBeUndefined();
  const clock = new ResonanceClock();
  clock.seek('alignment');
  clock.advance(.1);
  const time = clock.current;
  clock.pause();
  clock.advance(.1);
  expect(clock.current).toEqual(time);
  clock.release();
  clock.advance(.1);
  expect(clock.current).toBeCloseTo(time+.1);
});

it.each([
  ['io-europa', 8],
  ['europa-ganymede', 16],
  ['io-near', 8],
  ['io-far', 4],
] as const)('opens %s with a visible approach and holds the correct phase', (name, time) => {
  const clock = new ResonanceClock();
  expect(clock.stage(name, false)).toContain('Approaching');
  const start = clock.current;
  for (let i = 0; i < 30; i++) clock.advance(.1);
  expect(clock.current).toBeGreaterThan(start);
  expect(clock.current).toBeLessThan(time);
  for (let i = 0; i < 30; i++) clock.advance(.1);
  expect(clock.held).toBe(true);
  expect(clock.current).toBe(time);
  const instant = new ResonanceClock();
  expect(instant.stage(name, true)).toContain('Held at');
  expect(instant.current).toBe(time);
});

it('allows an explicit stop from the overview in either name order', () => {
  expect(guideRequest('Show me Europa and Io lining up',false)).toBe('io-europa');
  expect(guideRequest('Can you align Ganymede and Europa?',false)).toBe('europa-ganymede');
  expect(guideRequest('Show me Io at its closest',false)).toBe('io-near');
  for(const phrase of ['Next alignment', 'Europa and Io lining up', 'Show me Io and Ganymede lining up',
    'When do Io and Europa line up?', 'Never align Io and Europa', 'Show me Io and Europa lining up in 2030'])
    expect(guideRequest(phrase,false)).toBeUndefined();
});

it('changes the common moon playback rate without moving held or scrubbed phases', () => {
  const clock = new ResonanceClock();
  clock.current = 31.95;
  clock.setPace('half-speed');
  clock.advance(.1);
  expect(clock.current).toBeCloseTo(0);
  clock.pause();
  clock.setPace('double-speed');
  clock.advance(.1);
  expect(clock.current).toBeCloseTo(0);
  clock.release();
  clock.advance(.1);
  expect(clock.current).toBeCloseTo(.2);
  clock.scrub(3);
  for (let i = 0; i < 8; i++) clock.setPace('slower');
  expect(clock.pace()).toBe(.25);
  clock.advance(.1);
  expect(clock.current).toBe(3);
  clock.endScrub();
  clock.setPace('normal-speed');
  clock.advance(.1);
  expect(clock.current).toBeCloseTo(3.1);
  clock.seek('io-europa', false);
  clock.setPace('faster');
  for (let i = 0; i < 20; i++) clock.advance(.1);
  expect(clock.held).toBe(true);
  expect(clock.current).toBe(8);
});

it('stages opposite sides across phase zero without losing the next conjunction', () => {
  const clock = new ResonanceClock();
  expect(guideRequest('Show me Io and Europa on opposite sides of Jupiter', true)).toBe('opposite-sides');
  expect(guideRequest('Show me Io and Ganymede on opposite sides', true)).toBeUndefined();
  clock.stage('opposite-sides', false);
  expect(clock.current).toBe(28);
  for (let i=0;i<60;i++) clock.advance(.1);
  expect(clock.held).toBe(true);
  expect(clock.current).toBe(0);
  expect(clock.snapshot()).toContain('Held at Europa opposite');
  const shared = new ResonanceClock();
  shared.restore(clock.current, false);
  expect(shared.snapshot()).toBe(clock.snapshot());
  expect(clock.seek('alignment', true)).toContain('Io and Europa');
  expect(clock.current).toBe(8);
  clock.seek('opposite-sides', true);
  clock.seek('replay-alignment', true);
  expect(clock.current).toBe(24);
});

it('follows a requested tide without turning questions into navigation', () => {
  expect(guideRequest('Stella, show me Europa’s tides', false)).toBe('europa-flex');
  expect(guideRequest('Watch Ganymede flex', true)).toBe('ganymede-flex');
  expect(guideRequest('Show me how Jupiter stretches Europa', true)).toBe('europa-flex');
  expect(guideRequest('How does Jupiter stretch Europa?', true)).toBeUndefined();
  expect(guideRequest('Do not show me tides on Ganymede', true)).toBeUndefined();
});

it('distinguishes a directed comparison from asking about the moons', () => {
  expect(guideRequest('Show me the moons side by side',false)).toBe('tide-lineup');
  expect(guideRequest('Compare the moons’ tides',true)).toBe('tide-lineup');
  expect(guideRequest('Compare the tides on Io and Europa',true)).toBe('tide-lineup');
  expect(guideRequest('Which moons are stretching?',true)).toBeUndefined();
});

it('returns from a detour at the original speed and point in an alignment approach', () => {
  const clock = new ResonanceClock(0.5);
  clock.seek('alignment');
  clock.advance(0.08);
  const phase = clock.current;
  const restore = clock.checkpoint();
  clock.advance(0.08);
  const expected = clock.current;
  clock.release();
  clock.setPace('normal-speed');
  clock.seek('europa-ganymede', true);
  restore();
  expect(clock.current).toBe(phase);
  expect(clock.pace()).toBe(0.5);
  expect(clock.snapshot()).toContain('Approaching');
  clock.advance(0.08);
  expect(clock.current).toBe(expected);
});

it('keeps partial periods distinct from completed laps through pause, rewind and replay', () => {
  const clock = new ResonanceClock();
  const fractions = () => (['io','europa','ganymede'] as const).map(id => clock.orbitProgress(id));
  expect(fractions()).toEqual([0,0,0]);
  expect(clock.lapReading('How far is Europa?')).toBeUndefined();
  expect(clock.lapReading('How far has Io gone?')).toContain('No orbit count');
  clock.restoreLap(7, 12);
  clock.advance(.1);
  expect(fractions()).toEqual([.5,.75,.375]);
  expect(clock.lapReading('Stella, how far has Io gone?')).toContain('1 orbit since');
  expect(clock.lapReading('How much of an orbit has Europa completed?')).toContain('about 75%');
  expect(clock.lapReading('What do the dots below the moons mean?')).toContain('solid dot');
  clock.scrubPortrait(8 - 1e-10);
  expect(clock.orbitProgress('io')).toBe(0);
  clock.scrubPortrait(7.999);
  expect(clock.lapReading('How far along is Io?')).toContain('over 99%');
  clock.scrubPortrait(32);
  expect(fractions()).toEqual([0,0,0]);
  expect(clock.lapReading('How far has Ganymede gone?')).toMatch(/1 orbit since the count began\.$/);
  clock.playLap('replay');
  expect(fractions()).toEqual([0,0,0]);
});

it('counts full orbits from any phase, including across pauses, pace changes and detours', () => {
  const clock = new ResonanceClock();
  const counts = () => (['io','europa','ganymede'] as const).map(id=>clock.completedOrbits(id));
  clock.current = 29.123;
  clock.playLap();
  for (let i=0;i<80;i++) clock.advance(.1);
  expect(counts()).toEqual([1,0,0]);
  const restore = clock.checkpoint();
  clock.pause();
  clock.advance(.1);
  clock.setPace('double-speed');
  clock.release();
  for (let i=0;i<40;i++) clock.advance(.1);
  expect(counts()).toEqual([2,1,0]);
  clock.seek('alignment');
  expect(counts()).toEqual([-1,-1,-1]);
  restore();
  expect(counts()).toEqual([1,0,0]);
  for (let i=0;i<400;i++) clock.advance(.077);
  expect(clock.current).toBe(29.123);
  expect(clock.held).toBe(true);
  expect(counts()).toEqual([4,2,1]);
  clock.scrub(8,true);
  clock.endScrub();
  expect(counts()).toEqual([-1,-1,-1]);
  expect(clock.held).toBe(true);
});

it('requires an explicit one-lap request', () => {
  expect(oneLapRequest('Stella, can we watch one full Ganymede orbit?')).toBe(true);
  expect(oneLapRequest('How long is one Ganymede orbit?')).toBe(false);
  expect(oneLapRequest('Do not play one lap')).toBe(false);
});

it('rewinds a shared counted lap across phase zero and replays the original interval', () => {
  const clock = new ResonanceClock();
  clock.restoreLap(13,16);
  expect(clock.held).toBe(true);
  expect(clock.lapReading('How many laps so far?')).toContain('Io 2, Europa 1, Ganymede 0');
  clock.scrubPortrait(1);
  clock.endScrub();
  expect(clock.current).toBe(30);
  expect(clock.completedOrbits('io')).toBe(0);
  clock.scrubPortrait(99);
  clock.endScrub();
  expect(clock.current).toBe(29);
  expect(clock.completedOrbits('io')).toBe(4);
  clock.scrubPortrait(11);
  clock.endScrub();
  expect(clock.current).toBe(8);
  expect(clock.held).toBe(true);
  expect(oneLapRequest('Replay this lap')).toBe(true);
  clock.playLap('Replay this lap');
  expect(clock.current).toBe(29);
  expect(clock.held).toBe(false);
  expect(clock.completedOrbits('io')).toBe(0);
});

it('rewinds a counted lap across a longitude wrap in a moon close-up', () => {
  const clock = new ResonanceClock();
  clock.restoreLap(0, 16);
  clock.scrubPhase(-.2);
  clock.endScrub();
  expect(clock.current).toBeCloseTo(31.8);
  expect(clock.lapElapsed).toBeCloseTo(15.8);
  expect(clock.completedOrbits('europa')).toBe(0);
  clock.scrubPhase(32.1);
  clock.endScrub();
  expect(clock.lapElapsed).toBeCloseTo(16.1);
  expect(clock.completedOrbits('europa')).toBe(1);
  expect(clock.held).toBe(true);
});

it('counts neighboring conjunctions once at crossings, including across the phase seam', () => {
  const clock = new ResonanceClock();
  const tally = () => [clock.conjunctions('io'), clock.conjunctions('europa')];
  expect(clock.lapReading('How many alignments so far?')).toContain('No orbit count');
  clock.current = 8;
  clock.playLap();
  expect(tally()).toEqual([0, 0]);
  for (const [elapsed, io, europa] of [[8,0,1], [16,1,1], [31.99,1,1], [32,2,1], [7.99,0,0]]) {
    clock.scrubPortrait(elapsed);
    expect(tally()).toEqual([io, europa]);
  }
  clock.restoreLap(10, 22);
  expect(tally()).toEqual([2, 0]);
  expect(clock.lapReading('How many times did they line up?')).toContain('Io and Europa 2, Europa and Ganymede 0');
  expect(clock.lapReading('How many times have they lined up so far?')).toContain('opposite side');
  expect(clock.lapReading('Align Io and Europa')).toBeUndefined();
  clock.playLap('Replay this lap');
  expect(tally()).toEqual([0, 0]);
});

it('returns to the last recorded meeting across phase zero and finishes the same lap', () => {
  const clock = new ResonanceClock();
  clock.restoreLap(10, 32);
  expect(clock.revisit('io')).toContain('Io and Europa');
  expect(clock.current).toBe(8);
  expect(clock.lapElapsed).toBe(30);
  expect(clock.held).toBe(true);
  expect(clock.lapReading('Stella, show me the first Io and Europa alignment.')).toContain('Io and Europa');
  expect(clock.current).toBe(24);
  expect(clock.lapElapsed).toBe(14);
  expect(clock.conjunctions('io')).toBe(1);
  clock.release();
  for (let i = 0; i < 180; i++) clock.advance(0.1);
  expect(clock.held).toBe(true);
  expect(clock.current).toBe(10);
  expect(clock.completedOrbits('io')).toBe(4);
});

it('does not jump to a future gold mark or double count an opening conjunction', () => {
  const clock = new ResonanceClock();
  clock.restoreLap(16, 0);
  expect(clock.revisit('europa')).toBeUndefined();
  expect(clock.lapElapsed).toBe(0);
  clock.restoreLap(16, 32);
  expect(clock.revisit('europa')).toContain('Lap complete');
  expect(clock.lapElapsed).toBe(32);
});

it('does not announce an alignment for an arbitrary lap start or finish', () => {
  const clock = new ResonanceClock();
  clock.current = 2.8;
  clock.playLap();
  expect(alignmentBrief(clock.snapshot())).not.toContain('same direction');
  clock.restoreLap(2.8, 32);
  expect(alignmentBrief(clock.snapshot())).not.toContain('same direction');
  const selected: string[] = [];
  const detach = clock.followMeetings(pair => selected.push(pair));
  clock.revisit('europa');
  expect(clock.snapshot()).toContain('Europa and Ganymede');
  clock.revisit('io');
  detach();
  clock.restoreLap(16, 16);
  clock.revisit('europa');
  expect(selected).toEqual(['europa-ganymede', 'io-europa']);
});

it('revisits a trail point across zero without changing playback or losing the count', () => {
  const clock = new ResonanceClock();
  clock.selectSweep(-2);
  expect(clock.current).toBe(30);
  clock.advance(0.1);
  expect(clock.current).toBeCloseTo(30.1);
  clock.seek('io-europa',true);
  clock.selectSweep(6);
  clock.advance(0.1);
  expect(clock.current).toBe(6);
  expect(clock.held).toBe(true);
  expect(clock.heldPair).toBeUndefined();
  clock.restoreLap(0,32);
  clock.selectSweep(30);
  expect(clock.lapElapsed).toBe(30);
  expect(clock.held).toBe(true);
  clock.release();
  clock.selectSweep(28);
  clock.advance(0.1);
  expect(clock.lapElapsed).toBeCloseTo(28.1);
});

it('shows the two split alignments and answers without moving the clock', () => {
  const clock = new ResonanceClock();
  expect(guideRequest('Show me Io, Europa and Ganymede in a line', false)).toBe('opposite-sides');
  expect(guideRequest('Show me all three moons in a line', true)).toBe('opposite-sides');
  expect(guideRequest('Show me Io on the other side', true)).toBe('europa-ganymede');
  expect(guideRequest('Show me Europa on the other side', true)).toBe('opposite-sides');
  expect(guideRequest('Show all three moons on the same side', true)).toBeUndefined();
  for (const [stop, alone] of [['opposite-sides', 'europa'], ['europa-ganymede', 'io']] as const) {
    clock.stage(stop, true);
    const phase = clock.current;
    for (const id of ['io', 'europa', 'ganymede'] as const) {
      const gap = laplace(id, phase) - laplace('ganymede', phase);
      expect(Math.cos(gap)).toBeCloseTo(id === alone ? -1 : 1);
    }
    expect(clock.lapReading('Can all three line up on the same side?')).toContain('4:2:1');
    expect(clock.current).toBe(phase);
    expect(clock.held).toBe(true);
  }
});
