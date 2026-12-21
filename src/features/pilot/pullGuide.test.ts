import { expect, it } from 'vitest';
import { nextPullPhase, ResonanceClock } from './alignment';
import { solveElliptic } from '../../astronomy/keplerOrbit';
import { beats, displayEccentricity, stretch, laplace, type ResonantMoon } from './resonance';
import { accelerationShare } from './moonGravity';
import { accelerationReading, accelerationRequest, tidalRequest, pullPairs, type PullPair, pullComparison, pullStopRequest, pullRequest, readPull } from './pullGuide';
import { relativePull } from './moonReading';
import { viewLink } from './viewpoint';
import { neutral } from './model';

it('switches the highlighted moons only while comparing gravity', () => {
  expect(pullRequest('Next pair')).toBeUndefined();
  expect(pullRequest('Next pair', 'io-europa')).toBe('europa-ganymede');
  expect(pullRequest('Switch pairs', 'europa-ganymede')).toBe('io-ganymede');
  expect(pullRequest('Show me the next moon pair', 'io-ganymede')).toBe('io-europa');
  expect(pullRequest('What is the next pair?', 'io-ganymede')).toBeUndefined();
});

it('matches explicit requests in either order and leaves questions alone', () => {
  expect(pullRequest('Stella, show me gravity arrows')).toBe('io-europa');
  expect(pullRequest('Show the gravity between Ganymede and Europa')).toBe('europa-ganymede');
  expect(pullRequest('Show me how Io and Ganymede pull on one another.')).toBe('io-ganymede');
  expect(pullRequest('Can we see how the Galilean moons interact with each other?')).toBe('io-europa');
  expect(pullRequest('Show us how Ganymede and Europa influence one another')).toBe('europa-ganymede');
  expect(pullRequest('Hide the arrows')).toBe('off');
  expect(pullRequest('What do those teal arrows mean?')).toBe('explain');
  for (const text of [
    'How strong is the pull between Io and Europa?',
    'Show the pull between Io and Io',
    'Don’t show me the pull between Io and Europa',
    'show gravity between Io and Callisto',
  ])
    expect(pullRequest(text)).toBeUndefined();
  expect(readPull('__proto__')).toBeUndefined();
});

it('uses equal inverse-square forces on both ends throughout each pass', () => {
  for (const [a, b] of Object.values(pullPairs)) {
    let previous = 1;
    for (let i = 0; i <= 180; i++) {
      const angle = (i * Math.PI) / 180;
      const value = relativePull(a, b, angle);
      expect(value).toBe(relativePull(b, a, angle));
      expect(value).toBeGreaterThan(0);
      expect(value).toBeLessThanOrEqual(previous);
      previous = value;
    }
  }
  expect(relativePull('io', 'europa', 0)).toBe(1);
  expect(1 / relativePull('io', 'europa', Math.PI)).toBeCloseTo(19.22, 1);
});

it('shares only the visible orbit guide with the captured phase', () => {
  const view = { aim: neutral(), phase: 8, paused: true, pullPair: 'europa-ganymede' } as const;
  const params = (moon?: string) =>
    new URL(viewLink('https://example.org', { planet: 'jupiter', level: 'orbit', moon }, view)!).searchParams;
  expect(params().get('pull')).toBe(view.pullPair);
  expect(params('io').has('pull')).toBe(false);
});

it('recognizes explicit comparisons without advancing on questions, negation or mentions', () => {
  expect(pullStopRequest('Stella, show me the strongest pull!')).toBe('strongest');
  expect(pullStopRequest('Show them on opposite sides of Jupiter')).toBe('weakest');
  expect(pullStopRequest("Show us when they're closest together")).toBe('strongest');
  for (const text of [
    'When is the pull strongest?',
    'Don’t show the weakest pull',
    'the strongest pull',
    'Show Earth and Mars',
  ])
    expect(pullStopRequest(text)).toBeUndefined();
});

it('finds each gravity extreme in the displayed frame, including Io and Ganymede away from apsides', () => {
  for (const key of Object.keys(pullPairs) as PullPair[]) {
    const [a, b] = pullPairs[key];
    for (const circular of [false, true]) {
      const point = (id: ResonantMoon, t: number) => {
        const e = circular ? 0 : displayEccentricity(id);
        const peri = beats[id].peri;
        const anomaly = solveElliptic(laplace(id, t) - peri, e);
        return [Math.cos(anomaly) - e, Math.sin(anomaly) * Math.sqrt(1 - e * e)].map(
          (n) => Math.cos(peri) * n,
        );
      };
      const cosine = (t: number) => {
        const p = point(a, t),
          q = point(b, t);
        return (p[0] * q[0] + p[1] * q[1]) / (Math.hypot(...p) * Math.hypot(...q));
      };
      for (const now of [0, 2.4, 7.92, 15, 16, 19.1, 29.3, 31.999]) {
        for (const stop of ['strongest', 'weakest'] as const) {
          const end = nextPullPhase(key, stop, now, circular);
          expect(end).toBeGreaterThanOrEqual(now);
          expect(end).toBeLessThan(now + 32);
          expect(cosine(end)).toBeCloseTo(stop === 'strongest' ? 1 : -1, 10);
          expect(nextPullPhase(key, stop, end, circular)).toBe(end);
        }
      }
    }
  }
});

it('holds a selected pass, resumes from the same point and cancels stale labels on gesture or orbit change', () => {
  const clock = new ResonanceClock();
  clock.current = 31;
  expect(clock.seekPull('io-ganymede', 'weakest', false, false)).toMatch(/^Approaching weakest/);
  clock.advance(0.1);
  const restore = clock.checkpoint();
  clock.release();
  restore();
  for (let i = 0; i < 100; i++) clock.advance(0.1);
  expect(clock.held).toBe(true);
  expect(clock.snapshot()).toContain('Held at weakest modeled pull between Io and Ganymede');
  const phase = clock.current;
  clock.clearPullStop();
  expect(clock.snapshot()).toBe('Moon orbits paused.');
  expect(clock.current).toBe(phase);
  clock.release();
  clock.advance(0.1);
  expect(clock.current).toBeCloseTo(phase + 0.1);
  clock.seekPull('europa-ganymede', 'strongest', true, true);
  expect(clock.current).toBeCloseTo(16);
  clock.scrub(6, true);
  expect(clock.snapshot()).not.toMatch(/pull/);
  clock.endScrub();
  clock.seek('io-europa', true);
  expect(clock.snapshot()).toMatch(/Io and Europa conjunction/);
});

it('normalizes the tidal field to periapsis on each illustrated orbit', () => {
  for (const id of ['io','europa','ganymede'] as const) {
    const e = displayEccentricity(id);
    expect(stretch(id,0).strength).toBeCloseTo(1,12);
    expect(stretch(id,Math.PI).strength).toBeCloseTo(((1-e)/(1+e))**3,12);
    expect(stretch(id,1,0).strength).toBeCloseTo((1-e)**3,12);
    expect(stretch(id,2,0).strength).toBe(stretch(id,1,0).strength);
  }
});

it('keeps the tidal guide separate from the overview and named pairs', () => {
  expect(tidalRequest('Stella, can we see the tidal forces?')).toBe('on');
  expect(tidalRequest('Why does the far side bulge?')).toBe('explain');
  expect(tidalRequest('Hide the arrows')).toBe('off');
  expect(tidalRequest('Show gravity between Io and Europa')).toBeUndefined();
  expect(tidalRequest('Do not show tidal arrows')).toBeUndefined();
  const view = {aim:neutral(),phase:2,paused:true,reference:true,tidalArrows:true};
  const params = (moon?: string) => new URL(viewLink('https://example.org',
    {planet:'jupiter',level:'orbit',moon},view)!).searchParams;
  expect(params('io').get('pull')).toBe('tides');
  expect(params('europa').get('pull')).toBe('tides');
  expect(params().has('pull')).toBe(false);
});

it('matches a held alignment without overriding an explicit comparison', () => {
  expect(pullRequest('Show their pull')).toBeUndefined();
  expect(pullRequest('Show their pull', undefined, 'europa-ganymede')).toBe('europa-ganymede');
  expect(pullRequest('Show gravity arrows', undefined, 'europa-ganymede')).toBe('europa-ganymede');
  expect(pullRequest('Show the gravity between Io and Ganymede', undefined, 'europa-ganymede')).toBe('io-ganymede');
  expect(pullRequest('Next pair', 'io-europa', 'io-europa')).toBe('europa-ganymede');
});

it('selects both the pair and the requested phase without guessing on ambiguous commands', () => {
  expect(pullComparison('Stella, could you show us the strongest pull between Ganymede and Io?', 'io-europa'))
    .toEqual({ pair: 'io-ganymede', stop: 'strongest' });
  expect(pullComparison('Show me when Europa and Ganymede are farthest apart'))
    .toEqual({ pair: 'europa-ganymede', stop: 'weakest' });
  expect(pullComparison('Show me the weakest pull', 'io-europa')).toEqual({ pair: 'io-europa', stop: 'weakest' });
  for (const text of ['Show me the strongest pull', 'Are Io and Europa closest together?',
    'Don’t show me Io and Europa on opposite sides', 'Show me Io and Io closest together',
    'Show me the strongest pull between Io and Callisto']) {
    expect(pullComparison(text)).toBeUndefined();
  }
});

it('uses the companion mass for acceleration and normalizes each pair together', () => {
  for (const [a,b] of Object.values(pullPairs)) {
    const masses = { io: 5959.91547, europa: 3202.7121, ganymede: 9887.83275 };
    expect(Math.max(accelerationShare(a,b), accelerationShare(b,a))).toBe(1);
    expect(accelerationShare(a,b) * masses[a]).toBeCloseTo(accelerationShare(b,a) * masses[b], 7);
  }
  expect(accelerationReading('io-europa')).toMatch(/Europa is lighter.*1.86 times/);
  expect(accelerationReading('io-ganymede')).toMatch(/Io is lighter.*1.66 times/);
  expect(accelerationRequest('Stella, compare their accelerations.')).toBe('on');
  expect(accelerationRequest('Back to forces')).toBe('off');
  expect(accelerationRequest('Which moon accelerates more?')).toBe('explain');
  expect(accelerationRequest('Do not compare accelerations')).toBeUndefined();
});

it.each([8, 16, 24])('returns all three moons and the counted lap to phase %i', phase => {
  const clock = new ResonanceClock();
  clock.restoreSnapshot(phase, phase, 1, true);
  const key = clock.heldPair!;
  expect(pullComparison('Go back to that alignment', key)).toBeUndefined();
  clock.seekPull(key, 'strongest', false, false);
  expect(clock.lapElapsed).toBe(phase);
  clock.seekPull(key, 'weakest', false, false);
  for (let i=0;i<80;i++) clock.advance(.1);
  expect(clock.held).toBe(true);
  expect(clock.returnPair).toBe(key);
  expect(pullComparison('Go back to that alignment', key, clock.returnPair)).toEqual({pair:key,stop:'strongest'});
  expect(pullComparison('Do not go back to that alignment', key, clock.returnPair)).toBeUndefined();
  const far = clock.current;
  clock.seekPull(key, 'strongest', false, false);
  clock.advance(.1);
  expect(clock.current).not.toBe(far);
  expect(clock.held).toBe(false);
  for (let i=0;i<80;i++) clock.advance(.1);
  expect(clock.current).toBe(phase);
  expect(clock.heldPair).toBe(key);
  expect(clock.lapElapsed).toBe(phase);
  expect(clock.comparingCallisto()).toBe(true);
  expect(clock.returnPair).toBeUndefined();
  clock.release();
  clock.advance(.1);
  expect(clock.lapElapsed).toBeCloseTo(phase+.1);
});

it('can turn back mid-approach and drops the bookmark on a manual change', () => {
  const clock = new ResonanceClock();
  clock.restoreLap(8, 12);
  clock.seekPull('io-europa','weakest',true,false);
  clock.advance(.1);
  clock.seekPull('io-europa','strongest',true,true);
  expect(clock.lapElapsed).toBe(12);
  clock.seekPull('io-europa','weakest',true,true);
  clock.scrub(4, true);
  expect(clock.returnPair).toBeUndefined();
});
