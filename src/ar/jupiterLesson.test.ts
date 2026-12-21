import { expect, it } from 'vitest';
import { neutral } from '../features/pilot/model';
import { viewLink } from '../features/pilot/viewpoint';
import { ResonanceClock } from '../features/pilot/alignment';
import { jupiterLesson } from './jupiterLesson';

const snapshot = { aim: { ...neutral(), yaw: 1, pitch: -.7 }, paused: false, phase: 16, pace: .25, lapElapsed: 16 } as const;
const place = { level: 'orbit', planet: 'jupiter' } as const;
const origin = 'https://example.org';

it('transfers the held lap, focus and return pair independently of the headset pose', () => {
  const url = viewLink(origin, { ...place, moon: 'europa' }, {
    ...snapshot, fromPair: 'europa-ganymede', tidalArrows: true, reference: true,
  });
  const lesson = jupiterLesson(new URL(url!).search)!;
  expect(lesson).toMatchObject({ target: 'europa', gravity: 'europa-ganymede', tides: true, pace: .25 });
  expect(lesson).not.toHaveProperty('aim');
  const clock = new ResonanceClock();
  clock.restoreSnapshot(lesson.phase, lesson.elapsed, lesson.pace);
  clock.advance(.1);
  expect(clock.heldPair).toBe('europa-ganymede');
  expect(clock.completedOrbits('io')).toBe(2);
  clock.release();
  clock.advance(.1);
  expect(clock.current).toBeCloseTo(16.025);
  clock.restoreSnapshot(8, undefined, 1);
  expect(clock.held).toBe(true);
  expect(clock.counting).toBe(false);
});

it('distinguishes the lineup, orbit guide and Io layers', () => {
  const lineup = viewLink(origin, { ...place, feature: 'tide-lineup' }, { ...snapshot, circular: true });
  expect(jupiterLesson(new URL(lineup!).search)).toMatchObject({ lineup: true, circular: true, elapsed: 16 });
  const map = viewLink(origin, { ...place, feature: 'tide-lineup' }, { ...snapshot, portraitHeat: true });
  expect(jupiterLesson(new URL(map!).search)).toMatchObject({ lineup: true, portraitHeat: true, elapsed: 16 });
  expect(jupiterLesson(new URL(lineup!).search)?.portraitHeat).toBe(false);
  const orbit = viewLink(origin, place, { ...snapshot, pullPair: 'io-ganymede' });
  expect(jupiterLesson(new URL(orbit!).search)).toMatchObject({ target: 'jupiter', gravity: 'io-ganymede' });
  const response = viewLink(origin, place, { ...snapshot, pullPair: 'io-ganymede', acceleration:true });
  expect(jupiterLesson(new URL(response!).search)).toMatchObject({ gravity:'io-ganymede', acceleration:true });
  expect(jupiterLesson(new URL(orbit!).search)?.acceleration).toBe(false);
  for (const reference of [true, false]) {
    const io = viewLink(origin, { ...place, moon: 'io' }, { ...snapshot, reference, heat: !reference });
    expect(jupiterLesson(new URL(io!).search)).toMatchObject({ target: 'io', flex: reference });
  }
});

it('leaves unlinked and malformed room visits alone', () => {
  for (const query of ['', '?scene=resonance', '?scene=titan&viewpoint=1,0,0,1,1,16,0,0,0',
    '?scene=resonance&lap=33&viewpoint=1,0,0,1,1,16,0,0,0'])
    expect(jupiterLesson(query)).toBeUndefined();
});

it('carries a catalog measurement only from an active Io infrared map', () => {
  const snapshot = '&jiram=JRM173&lap=16&viewpoint=1,0,0,1,1,16,0,1,0';
  for (const scene of ['io-flex', 'io-heat']) {
    const query = '?scene=' + scene + snapshot;
    expect(jupiterLesson(query)).toMatchObject({
      target: 'io', flex: false, site: { code: 'JRM173', name: 'Pele' }, elapsed: 16,
    });
    expect(jupiterLesson(query.replace('JRM173', 'JRM999'))?.site).toBeUndefined();
    expect(jupiterLesson(query.replace('16,0,1,0', '16,0,0,0'))?.site).toBeUndefined();
  }
  expect(jupiterLesson('?scene=resonance&follow=europa' + snapshot)?.site).toBeUndefined();
});

it('transfers a counted Callisto comparison only in the overview', () => {
  const share = { ...snapshot, callisto: true };
  const url = viewLink(origin, place, share)!;
  expect(jupiterLesson(new URL(url).search)).toMatchObject({ target: 'jupiter', elapsed: 16, callisto: true });
  const focus = viewLink(origin, { ...place, moon: 'europa' }, share)!;
  expect(jupiterLesson(new URL(focus).search)?.callisto).toBeUndefined();
  const invalid = new URL(url);
  invalid.searchParams.delete('lap');
  expect(jupiterLesson(invalid.search)?.callisto).toBeUndefined();
});
