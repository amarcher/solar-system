import { expect, it } from 'vitest';
import { ResonanceClock } from './alignment';
import { seekTide, tideRange, tideStopRequest, nextSource, sourceRequest, sourceLabel } from './tideSource';
import { relativeTide } from './moonReading';
import { jupiterLesson } from '../../ar/jupiterLesson';
import { viewLink } from './viewpoint';
import { neutral } from './model';

it('starts a general tidal influence request with Europa acting on Io', () => {
  const example = sourceRequest('Show Europa’s tide on Io');
  expect(sourceRequest('Show me the tidal influence of Jupiter’s moons upon one another')).toEqual(example);
  expect(sourceRequest('Could we see the tides between Jupiter’s moons?')).toEqual(example);
  expect(sourceRequest('Show Europa’s tidal influence on Io')).toEqual(example);
  expect(sourceRequest('What is the tidal influence of Jupiter’s moons on one another?')).toBeUndefined();
  expect(sourceRequest('Don’t show the tides between Jupiter’s moons')).toBeUndefined();
  expect(sourceRequest('Show the gravity between Jupiter’s moons')).toBeUndefined();
});

it('cycles through the other two moons and Jupiter without confusing questions and commands', () => {
  for (const target of ['io', 'europa', 'ganymede'] as const) {
    const first = nextSource(target),
      second = nextSource(target, first);
    expect(new Set([target, first?.source, second?.source])).toEqual(new Set(['io', 'europa', 'ganymede']));
    expect(nextSource(target, second)).toBeUndefined();
    for (const field of [first, second, undefined]) {
      expect(sourceRequest(sourceLabel(target, field))).toEqual({ target, field });
    }
  }
  expect(sourceRequest('Show Europa’s tide on this moon', 'io')?.field).toEqual({
    target: 'io',
    source: 'europa',
  });
  expect(sourceRequest('How strong is Europa’s tide on Io?')).toBeUndefined();
  expect(sourceRequest('Show Io’s tides on Io')).toBeUndefined();
  expect(sourceRequest('Show Io’s tide on it')).toBeUndefined();
});

it('compares tidal gradients at fixed mean radii and keeps the same pair through a headset handoff', () => {
  expect(relativeTide('io', 'europa', Math.PI)).toBeCloseTo((249300 / 1092900) ** 3, 10);
  expect(relativeTide('ganymede', 'europa', 0)).toBeCloseTo(1, 10);
  const tideSource = { target: 'io', source: 'europa' } as const;
  const url = new URL(
    viewLink(
      'https://localhost',
      { level: 'orbit', planet: 'jupiter', moon: 'io' },
      { aim: neutral(), paused: true, phase: 4, reference: true, tidalArrows: true, tideSource },
    )!,
  );
  expect(jupiterLesson(url.search)?.tideSource).toEqual(tideSource);
  url.searchParams.set('tideSource', 'io');
  expect(jupiterLesson(url.search)?.tideSource).toBeUndefined();
  url.searchParams.set('tideSource', 'europa');
  url.searchParams.delete('pull');
  expect(jupiterLesson(url.search)?.tideSource).toBeUndefined();
});

it('keeps numerical questions separate from requests to move to a tidal extreme', () => {
  expect(tideStopRequest('Stella, show me the weakest tide.')).toBe('weakest');
  expect(tideStopRequest('Can we see the strongest direct tide?')).toBe('strongest');
  expect(tideStopRequest('How much does that tide change?')).toBe('compare');
  expect(tideStopRequest('Which moon raises the strongest tide on Io?')).toBeUndefined();
  expect(tideStopRequest('Show the strongest pull')).toBeUndefined();
  expect(tideRange({ source: 'europa', target: 'io' })).toContain('84 times');
});

it('holds both extrema for every source, including non-neighbors, and forgets stale stops', () => {
  for (const target of ['io', 'europa', 'ganymede'] as const) {
    for (const source of ['io', 'europa', 'ganymede'] as const) {
      if (source === target) continue;
      const clock = new ResonanceClock();
      const pair = { source, target };
      for (const stop of ['weakest', 'strongest'] as const) {
        seekTide(clock, pair, stop, false, false);
        for (let i = 0; i < 150; i++) clock.advance(0.05);
        expect(clock.snapshot()).toContain('Held at ' + stop + ' modeled tide');
        const phase = clock.current;
        clock.keepTidePair(undefined);
        expect(clock.snapshot()).not.toContain('modeled tide');
        clock.advance(0.05);
        expect(clock.current).toBe(phase);
      }
    }
  }
});
