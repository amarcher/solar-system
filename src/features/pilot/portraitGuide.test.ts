import { afterEach, expect, it, vi } from 'vitest';
import { ResonanceClock } from './alignment';
import type { ResonantMoon } from './resonance';

afterEach(() => {
  vi.restoreAllMocks();
});

function setup() {
  const clock = new ResonanceClock();
  const follow = vi.fn();
  const ask = (text: string, cinema = false) =>
    clock.portraits.answer(text, { cinema, follow, count: (id) => clock.completedOrbits(id) });
  return { clock, ask, follow };
}

it('identifies a moon from the actual orbit tally and leaves the held lap intact', () => {
  const { clock, ask, follow } = setup();
  expect(ask('Which moon has gone around twice?')).toMatch(/No count/);
  clock.restoreSnapshot(16, 16, 1);
  expect(ask('Which moon has gone around twice?')).toMatch(/^Io.*2 orbits/);
  expect(ask('Which one went around once so far?')).toMatch(/^Europa.*1 orbit /);
  expect(ask('Which moon has orbited four times?')).toMatch(/^None/);
  expect(clock.current).toBe(16);
  expect(clock.held).toBe(true);
  expect(follow).not.toHaveBeenCalled();
});

it('keeps the highlight independent of simulation time and expires a follow-up', () => {
  const now = vi.spyOn(performance, 'now').mockReturnValue(500);
  const { clock, ask, follow } = setup();
  ask('Which one is Europa?');
  expect(clock.portraits.strength('europa', true)).toBe(1);
  now.mockReturnValue(1000);
  clock.advance(0.2);
  expect(clock.portraits.strength('europa', false)).toBe(1);
  ask('Highlight the purple dot');
  expect(clock.portraits.strength('europa', false)).toBe(0);
  now.mockReturnValue(6001);
  expect(clock.portraits.strength('ganymede', true)).toBe(0);
  expect(ask('Follow that one')).toMatch(/Which moon/);
  expect(follow).not.toHaveBeenCalled();
});

it.each<[string, ResonantMoon]>([
  ['gold', 'io'],
  ['blue', 'europa'],
  ['violet', 'ganymede'],
])('follows the %s track only on request', (color, id) => {
  const { ask, follow } = setup();
  expect(ask('Stella, which moon has the ' + color + ' dot?')).toContain(color + ' track');
  expect(follow).not.toHaveBeenCalled();
  ask('Follow the highlighted moon');
  expect(follow).toHaveBeenCalledWith(id);
  ask('Follow that one');
  expect(follow).toHaveBeenCalledTimes(1);
  ask('Follow the ' + color + ' one');
  expect(follow).toHaveBeenCalledTimes(2);
});

it('keeps cinema clean and leaves mixed requests and unrelated questions alone', () => {
  const { ask, follow, clock } = setup();
  expect(ask('Which moon goes around fastest?', true)).toMatch(/^Io/);
  expect(clock.portraits.strength('io', true)).toBe(0);
  for (const q of [
    'Which moon is stretching?',
    'Do not follow Europa',
    'Is Io faster than Europa?',
    'Point out Io then land',
    'Follow blue and gold',
  ])
    expect(ask(q)).toBeUndefined();
  expect(follow).not.toHaveBeenCalled();
});

it('preserves a requested stretching guide through pause and replay without changing an ordinary lap', () => {
  const { clock, ask } = setup();
  clock.figures.europa.stretch = 1.115;
  clock.playLap();
  expect(clock.stretchLight('europa')).toBe(0);
  clock.playLap('show me one lap of stretching', true);
  clock.pause(true);
  expect(clock.stretchLight('europa')).toBeCloseTo(1);
  ask('Point out Io');
  expect(clock.portraits.strength('europa', true, clock.stretchLight('europa'))).toBe(0);
  clock.playLap('replay');
  expect(clock.stretchLight('europa')).toBeCloseTo(1);
  clock.clearLap();
  expect(clock.stretchLight('europa')).toBe(0);
});

it('compares mean diameters on request without advancing the orbital clock', () => {
  const { ask, clock, follow } = setup();
  const time = vi.spyOn(performance, 'now').mockReturnValue(500);
  expect(ask('Are they really the same size?')).toContain('Ganymede is largest');
  expect(ask('Do they really stretch that much?')).toContain('timing');
  expect(ask('Do not show me their real sizes')).toBeUndefined();
  expect(clock.portraits.sizeMix(false)).toBe(0);
  expect(ask('Stella, can we see them to scale?')).toContain('relative sizes');
  expect(clock.portraits.sizeMix(true)).toBe(1);
  time.mockReturnValue(800);
  expect(clock.portraits.sizeMix(false)).toBeCloseTo(.5);
  time.mockReturnValue(6500);
  expect(clock.portraits.sizeMix(false)).toBe(1);
  expect(ask('Is this to scale?')).toContain('mean diameters');
  time.mockReturnValue(10500);
  expect(clock.portraits.sizeMix(true)).toBe(0);
  expect(clock.portraits.sizeMix(false)).toBe(0);
  expect(follow).not.toHaveBeenCalled();
});

it('identifies the size extremes without resizing or navigating', () => {
  const { ask, clock, follow } = setup();
  expect(ask('Which moon is the biggest?')).toMatch(/^Ganymede/);
  expect(ask('Which one is smallest?')).toMatch(/^Europa/);
  expect(clock.portraits.sizeMix(true)).toBe(0);
  expect(follow).not.toHaveBeenCalled();
});
