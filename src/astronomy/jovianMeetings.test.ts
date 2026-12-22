import { beforeAll, it, expect } from 'vitest';
import { preload } from './AstronomyService';
import { approachTime, relativePull, comparePull, meetingRequest, nextMeeting, meetingDistance, separation, thirdLongitude, pairs } from './jovianMeetings';
import { referencePole, moonOrbitShape, moonOrbitPoint } from './moonOrbitShape';
import { getMoonById } from '../data/moons';
import { sampleGalileanOrbit } from './galileanOrbit';

beforeAll(async () => {
  await preload();
});
const day = 86400000;
it.each(['inner', 'outer'] as const)('finds successive %s meetings in the rendered orbit frame', (pair) => {
  const pole = referencePole('jupiter');
  for (const year of [1999, 2026, 2050]) {
    let start = Date.UTC(year, 11, 17, 5, 30);
    for (let i = 0; i < 4; i++) {
      const t = nextMeeting(pair, start)!;
      expect(t).toBeGreaterThan(start);
      const days = (t - start) / day;
      expect(days).toBeLessThan(pair === 'inner' ? 3.7 : 7.3);
      if (i) expect(days).toBeGreaterThan(pair === 'inner' ? 3.3 : 6.8);
      expect(separation(pair, t - 1)).toBeLessThan(0);
      expect(separation(pair, t)).toBeGreaterThanOrEqual(0);
      expect(nextMeeting(pair, t - 1)).toBe(t);
      const [a, b] = pairs[pair].map((id) => {
        const shape = moonOrbitShape(getMoonById(id)!, 'orrery');
        sampleGalileanOrbit(shape, id, t);
        return moonOrbitPoint(shape, 2, shape.mean, pole.clone()).applyQuaternion(shape.frame).projectOnPlane(pole);
      });
      expect(a.angleTo(b)).toBeLessThan(1e-6);
      expect(meetingDistance(pair, t)).toBeGreaterThan(pair === 'inner' ? 220000 : 370000);
      expect(meetingDistance(pair, t)).toBeLessThan(pair === 'inner' ? 270000 : 430000);
      const comparison = comparePull(pair,t)!;
      const { opposition, far, near, ratio, gradient } = comparison;
      expect(approachTime(comparison, -1)).toBe(opposition);
      expect(approachTime(comparison, 1.1)).toBe(t);
      expect(approachTime(comparison, .5)).toBe(Math.round((opposition+t)/2));
      expect(gradient).toBeCloseTo((meetingDistance(pair,opposition)/meetingDistance(pair,t))**3,9);
      expect(opposition).toBeLessThan(t);
      expect(nextMeeting(pair, opposition)).toBe(t);
      expect(separation(pair, opposition)).toBeGreaterThan(3.14);
      expect(separation(pair, opposition + 1)).toBeLessThan(-3.14);
      expect(far).toBeGreaterThan(pair === 'inner' ? 1050000 : 1700000);
      expect(far).toBeLessThan(pair === 'inner' ? 1120000 : 1770000);
      expect(near).toBe(meetingDistance(pair, t));
      expect(ratio).toBeCloseTo((meetingDistance(pair, opposition) / near) ** 2, 9);
      if (year === 2026 && !i) expect(ratio.toFixed(1)).toBe(pair === 'inner' ? '17.8' : '18.0');
      const angle = thirdLongitude(pair, t);
      expect(Math.abs(angle)).toBeCloseTo(pair === 'inner' ? 90 : 180, -1);
      if (i && pair === 'inner') expect(angle * thirdLongitude(pair, start)).toBeLessThan(0);
      start = t;
    }
  }
});
it('compares the same pair to its own baseline, with separate force and gradient scales',()=>{
  expect(relativePull(100,100)).toEqual({ratio:1,gradient:1});
  expect(relativePull(100,50)).toEqual({ratio:4,gradient:8});
  expect(meetingRequest('Play the full approach')).toBeUndefined();
  expect(meetingRequest('Do not play the full approach','inner')).toBeUndefined();
  expect(meetingRequest('Play the full approach','inner')).toEqual({action:'replay'});
  expect(meetingRequest('Compare their pull and tides','outer')).toEqual({action:'tide'});
  expect(meetingRequest('Show the tide graph','inner')).toEqual({action:'graph'});
  expect(meetingRequest('Show the tide graph')).toBeUndefined();
  expect(meetingRequest('How strong is the tidal gradient on Titan?','inner')).toBeUndefined();
});
it('distinguishes forecasts and playback and leaves unspecified pairs alone', () => {
  expect(meetingRequest('Show me the next one')).toBeUndefined();
  expect(meetingRequest('Show them on opposite sides')).toBeUndefined();
  expect(meetingRequest('Do not show them on opposite sides', 'outer')).toBeUndefined();
  expect(meetingRequest('Why does this alignment matter?', 'inner')).toEqual({action:'pull'});
  expect(meetingRequest('Do not show the other pair', 'inner')).toBeUndefined();
  expect(meetingRequest('Where is Io?', 'inner')).toBeUndefined();
  expect(meetingRequest('Where is Io?', 'outer')).toEqual({ action: 'locate', pair: 'outer' });
  expect(meetingRequest('When will Europa and Io line up?')).toEqual({ action: 'predict', pair: 'inner' });
  expect(meetingRequest('Show us the next Europa and Ganymede alignment')).toEqual({
    action: 'watch',
    pair: 'outer',
  });
  expect(meetingRequest('Do not show me the next Io and Europa alignment')).toBeUndefined();
  expect(meetingRequest('Show me the next Io and Ganymede alignment')).toBeUndefined();
});
