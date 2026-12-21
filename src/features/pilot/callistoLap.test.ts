import { expect, it } from 'vitest';
import { ResonanceClock } from './alignment';
import { callistoRequest, callistoTurns } from './callistoLap';
import { cycleSeconds } from './resonance';

it('uses elapsed time across the phase wrap and preserves the count on toggle', () => {
  const clock = new ResonanceClock();
  clock.restoreSnapshot(2, 16, 1);
  expect(clock.compareCallisto(true)).toContain('21%');
  expect(clock.held).toBe(true);
  expect(clock.completedOrbits('io')).toBe(2);
  clock.compareCallisto(false);
  expect(clock.current).toBe(2);
  expect(clock.lapElapsed).toBe(16);
  clock.compareCallisto(true);
  clock.release();
  for (let i = 0; i < 1100; i++) clock.advance(1 / 60);
  expect(clock.held).toBe(true);
  expect(clock.lapElapsed).toBe(cycleSeconds);
  expect(callistoTurns(clock.lapElapsed!)).toBeCloseTo(0.4287, 3);
  expect(clock.lapReading('How far has Callisto gone?')).toContain('43%');
  clock.playLap('replay');
  expect(clock.comparingCallisto()).toBe(true);
  expect(clock.lapElapsed).toBe(0);
  clock.clearLap();
  expect(clock.comparingCallisto()).toBe(false);
});

it('leaves ordinary Callisto navigation and science questions alone', () => {
  expect(callistoRequest('Stella, could we compare Callisto with Ganymede?')).toBe('show');
  expect(callistoRequest('Hide Callisto')).toBe('hide');
  expect(callistoRequest('Land on Callisto')).toBeUndefined();
  expect(callistoRequest('Show me Callisto’s surface')).toBeUndefined();
  expect(callistoRequest('What about Callisto?')).toBeUndefined();
});
