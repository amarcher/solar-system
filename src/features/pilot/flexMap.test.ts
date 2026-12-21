import { expect, it } from 'vitest';
import { ResonanceClock } from './alignment';
import { flexBand, flexPeak, flexRequest, holdFlex } from './flexMap';
import { flexActivity } from './ioInterior';
import { displayEccentricity, laplace } from './resonance';
import { trueAnomaly } from '../../astronomy/moonOrbitShape';
import { solveElliptic } from '../../astronomy/keplerOrbit';
import { insetDistance } from './orbitInset';

it('locates both fastest-changing tides on the rendered ellipse, including damped orbits', () => {
  for (const fraction of [1, 0.77, 0.39, 0.16]) {
    const clock = new ResonanceClock();
    clock.setForcing(false, fraction);
    const e = fraction * displayEccentricity('io');
    const peak = flexPeak(e);
    const field = (mean: number) => 1 / (1 - e * Math.cos(solveElliptic(mean, e))) ** 3;
    const rate = (mean: number) => (field(mean + 0.00001) - field(mean - 0.00001)) / 0.00002;
    for (const sign of [1, -1, 1, -1]) {
      const prior = clock.current;
      holdFlex(clock, 'next');
      expect(clock.current).toBeGreaterThan(prior);
      expect(clock.held).toBe(true);
      expect(clock.scrubbing).toBe(false);
      const mean = laplace('io', clock.current);
      expect(sign * rate(mean)).toBeLessThan(0);
      for (const dt of [-0.01, 0.01]) expect(Math.abs(rate(mean))).toBeGreaterThan(Math.abs(rate(mean + dt)));
      const angle = trueAnomaly(solveElliptic(mean, e), e);
      const radius = insetDistance('io', angle, e);
      expect(radius * Math.cos(angle)).toBeCloseTo(peak.x, 8);
      expect(radius * Math.sin(angle)).toBeCloseTo(sign * peak.y, 8);
      expect(flexActivity(mean, e)).toBeCloseTo(peak.power, 8);
      clock.advance(0.05);
      expect(clock.ioForcing?.fraction).toBe(fraction);
    }
  }
  expect(flexPeak(0).power).toBe(0);
  expect(flexBand(0)).not.toMatch(/NaN|Infinity/);
});

it('respects the orbit comparison, current drag and count bounds', () => {
  const clock = new ResonanceClock();
  expect(holdFlex(clock, 'next', true)).toContain('circular');
  expect(clock.held).toBe(false);
  clock.scrubPhase(1);
  expect(holdFlex(clock, 'inbound')).toContain('Release');
  clock.endScrub();
  clock.restoreLap(31.9, 31.9);
  expect(holdFlex(clock, 'next')).toContain('counted lap');
  expect(clock.portraitTime).toBe(31.9);
  clock.restoreLap(31.9, 10);
  holdFlex(clock, 'next');
  expect(clock.current).toBeCloseTo(flexPeak(0.085).offset);
  expect(clock.portraitTime).toBeCloseTo(10.1 + clock.current);
  clock.setForcing(false, 0.001);
  expect(holdFlex(clock, 'next')).toContain('round');
});

it('keeps commands about the map distinct from heat measurements', () => {
  expect(flexRequest('Stella, show me the next flex peak.')).toBe('next');
  expect(flexRequest('pause at the inbound flex peak')).toBe('inbound');
  expect(flexRequest('What are the copper arcs?')).toBe('explain');
  for (const q of ['show the hottest spot', 'what is the temperature', 'do not show peak flexing'])
    expect(flexRequest(q)).toBeUndefined();
});
